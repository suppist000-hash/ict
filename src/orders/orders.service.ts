import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';
import { literalSearch, mongoId } from '../common/database';
import { addDays, dateBoundary } from '../common/local-date';
import { Customer } from '../customers/customer.schema';
import { StockService } from '../products/stock.service';
import { Order, OrderLine } from './order.schema';
import { OrderDto } from './order.dto';
import { OrderQueryDto } from './order-query.dto';
import { paymentMethods } from './payment';

const orderNumberOf = (id: Types.ObjectId) => `SO-${id.toHexString().toUpperCase()}`;
type OrderRecord = Order & { _id: Types.ObjectId };

function summary(order: OrderRecord, customerName = order.customerName ?? null) {
  return {
    _id: order._id,
    orderNumber: order.orderNumber ?? orderNumberOf(order._id),
    createdAt: order.createdAt,
    customerId: order.customerId,
    customerName,
    status: order.status,
    total: order.total,
    paymentMethod: order.paymentMethod ?? null,
  };
}

function detail(order: OrderRecord, customerName?: string | null) {
  return {
    ...summary(order, customerName),
    items: order.items.map(({ productId, sku, name, price, quantity, lineTotal }) => ({
      productId, sku, name, price, quantity,
      lineTotal: lineTotal ?? Math.round(price * quantity * 100) / 100,
    })),
  };
}

@Injectable()
export class OrdersService {
  constructor(
    @InjectModel(Order.name) private readonly orders: Model<Order>,
    @InjectModel(Customer.name) private readonly customers: Model<Customer>,
    private readonly stock: StockService,
  ) {}

  create(dto: OrderDto, userId: string) {
    if (!paymentMethods.includes(dto.paymentMethod)) throw new BadRequestException('Payment method is required');
    const id = new Types.ObjectId();
    const orderNumber = orderNumberOf(id);
    const customerId = dto.customerId ? mongoId(dto.customerId) : null;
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
      let customerName: string | undefined;
      if (customerId) {
        // The write conflicts with concurrent deactivation and serializes the two operations.
        const customer = await this.customers.findOneAndUpdate(
          { _id: customerId, active: { $ne: false } }, { $inc: { checkoutVersion: 1 } }, { session, timestamps: false },
        ).select('name');
        if (!customer) {
          if (!await this.customers.exists({ _id: customerId }).session(session)) throw new NotFoundException('Customer not found');
          throw new ConflictException('Customer is inactive');
        }
        customerName = customer.name;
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
        _id: id, orderNumber, customerId, customerName, paymentMethod: dto.paymentMethod,
        items, total: totalCents / 100, createdBy: userId,
      }], { session });
      return detail(order);
        _id: id, orderNumber, customerId, items, total: totalCents / 100, createdBy: userId,
        status: 'COMPLETED',
      }], { session });
      return this.view(order.toObject());
    });
  }

  async findByCustomer(id: string) {
    const customerId = mongoId(id);
    const orders = await this.orders.find({ customerId, status: 'COMPLETED' })
      .sort({ createdAt: -1, _id: -1 }).lean();
    return orders.map(order => detail(order));
  }

  private async customerNames(orders: OrderRecord[]) {
    const missing = [...new Set(orders.flatMap(order => order.customerId && !order.customerName && Types.ObjectId.isValid(order.customerId) ? [order.customerId] : []))];
    const customers = await this.customers.find({ _id: { $in: missing } }).select('name').lean();
    return new Map(customers.map(customer => [customer._id.toString(), customer.name]));
  }

  async list(query: OrderQueryDto) {
    const { page, limit } = query;
    const filter: FilterQuery<Order> = { status: 'COMPLETED' };
    const from = query.from ? dateBoundary(query.from) : undefined;
    const to = query.to ? dateBoundary(addDays(query.to, 1)) : undefined;
    if (from && to && from >= to) throw new BadRequestException('Start date must be on or before end date');
    if (from || to) filter.createdAt = { ...(from && { $gte: from }), ...(to && { $lt: to }) };
    const clauses: FilterQuery<Order>[] = [];
    const number = query.number?.trim();
    if (number) {
      const match = literalSearch(number);
      clauses.push({ $or: [
        { orderNumber: match },
        { orderNumber: { $exists: false }, $expr: { $regexMatch: { input: { $concat: ['SO-', { $toString: '$_id' }] }, regex: match } } },
      ] });
    }
    const customer = query.customer?.trim();
    if (customer) {
      const match = literalSearch(customer);
      const ids = await this.customers.find({ name: match }).distinct('_id');
      clauses.push({ $or: [{ customerName: match }, { customerId: { $in: ids.map(String) } }] });
    }
    if (clauses.length) filter.$and = clauses;
    const [orders, total] = await Promise.all([
      this.orders.find(filter).select('-items').sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      this.orders.countDocuments(filter),
    ]);
    const names = await this.customerNames(orders);
    return {
      page, limit, total,
      items: orders.map(order => summary(order, order.customerName ?? names.get(order.customerId ?? '') ?? null)),
    };
  }

  async findOne(id: string) {
    const order = await this.orders.findOne({ _id: mongoId(id), status: 'COMPLETED' }).lean();
    if (!order) throw new NotFoundException('Order not found');
    const names = await this.customerNames([order]);
    return detail(order, order.customerName ?? names.get(order.customerId ?? '') ?? null);
    const orders = await this.orders.find({
      customerId,
      $or: [{ status: 'COMPLETED' }, { status: { $exists: false } }],
    }).sort({ createdAt: -1, _id: -1 }).lean();
    return orders.map(order => this.view(order));
  }

}
