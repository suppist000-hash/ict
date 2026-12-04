import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { mongoId } from '../common/database';
import { Customer } from '../customers/customer.schema';
import { StockService } from '../products/stock.service';
import { Order, OrderLine } from './order.schema';
import { OrderDto } from './order.dto';

@Injectable()
export class OrdersService {
  constructor(
    @InjectModel(Order.name) private readonly orders: Model<Order>,
    @InjectModel(Customer.name) private readonly customers: Model<Customer>,
    private readonly stock: StockService,
  ) {}

  private view(order: Record<string, any>) {
    return {
      ...order,
      status: order.status ?? 'COMPLETED',
      orderNumber: order.orderNumber ?? `SO-${order._id.toString().toUpperCase()}`,
      items: (order.items ?? []).map((item: OrderLine) => ({
        ...item,
        lineTotal: item.lineTotal ?? Math.round(item.price * item.quantity * 100) / 100,
      })),
    };
  }

  private groupItems(items: { productId: string; quantity: number }[]) {
    const quantities = new Map<string, number>();
    for (const item of items) {
      const productId = mongoId(item.productId);
      const quantity = (quantities.get(productId) ?? 0) + item.quantity;
      if (!Number.isSafeInteger(quantity)) throw new BadRequestException('Order quantity is too large');
      quantities.set(productId, quantity);
    }
    return quantities;
  }

  create(dto: OrderDto, userId: string) {
    const id = new Types.ObjectId();
    const orderNumber = `SO-${id.toHexString().toUpperCase()}`;
    const customerId = dto.customerId ? mongoId(dto.customerId) : null;
    const quantities = this.groupItems(dto.items);

    return this.orders.db.transaction(async session => {
      if (customerId && !await this.customers.exists({ _id: customerId, active: { $ne: false } }).session(session)) {
        throw new NotFoundException('Customer not found or inactive');
      }

      const items: OrderLine[] = [];
      let totalCents = 0;
      for (const [productId, quantity] of quantities) {
        const product = await this.stock.change(productId, -quantity, 'sale', userId, session, null, orderNumber);
        const lineCents = Math.round(product.price * quantity * 100);
        totalCents += lineCents;
        if (!Number.isSafeInteger(totalCents)) throw new BadRequestException('Order total is too large');
        items.push({ productId, sku: product.sku, name: product.name, price: product.price, quantity, lineTotal: lineCents / 100 });
      }
      const [order] = await this.orders.create([{
        _id: id, orderNumber, customerId, items, total: totalCents / 100, createdBy: userId,
        status: 'COMPLETED',
      }], { session });
      return this.view(order.toObject());
    });
  }

  async findByCustomer(id: string) {
    const customerId = mongoId(id);
    const orders = await this.orders.find({
      customerId,
      $or: [{ status: 'COMPLETED' }, { status: { $exists: false } }],
    }).sort({ createdAt: -1, _id: -1 }).lean();
    return orders.map(order => this.view(order));
  }

}
