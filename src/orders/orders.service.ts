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

  create(dto: OrderDto, userId: string) {
    const id = new Types.ObjectId();
    const orderNumber = `SO-${id.toHexString().toUpperCase()}`;
    const customerId = dto.customerId ? mongoId(dto.customerId) : null;
    const quantities = new Map<string, number>();
    for (const item of dto.items) {
      const productId = mongoId(item.productId);
      const quantity = (quantities.get(productId) ?? 0) + item.quantity;
      if (!Number.isSafeInteger(quantity)) throw new BadRequestException('Order quantity is too large');
      quantities.set(productId, quantity);
    }

    return this.orders.db.transaction(async session => {
      if (customerId && !await this.customers.exists({ _id: customerId }).session(session)) {
        throw new NotFoundException('Customer not found');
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
      }], { session });
      return order;
    });
  }

  async findByCustomer(id: string) {
    const customerId = mongoId(id);
    const orders = await this.orders.find({ customerId, status: 'COMPLETED' })
      .sort({ createdAt: -1, _id: -1 }).lean();
    return orders.map(order => ({
      ...order,
      orderNumber: order.orderNumber ?? `SO-${order._id.toHexString().toUpperCase()}`,
      items: order.items.map(item => ({
        ...item,
        lineTotal: item.lineTotal ?? Math.round(item.price * item.quantity * 100) / 100,
      })),
    }));
  }
}
