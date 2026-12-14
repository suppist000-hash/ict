import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model, Types } from 'mongoose';
import { accentInsensitiveSearch, literalSearch, mongoId } from '../common/database';
import { addDays, dateBoundary } from '../common/local-date';
import { Customer } from '../customers/customer.schema';
import { StockService } from '../products/stock.service';
import { Order, OrderLine } from './order.schema';
import { OrderDto } from './order.dto';
import { OrderQueryDto } from './order-query.dto';
import { paymentMethods } from './payment';

const orderNumberOf = (id: Types.ObjectId) => `SO-${id.toHexString().toUpperCase()}`;
type OrderRecord = Order & { _id: Types.ObjectId };
type ProductSnapshot = { price: number; sku: string; name: string };

function summary(order: OrderRecord, customerName = order.customerName ?? null) {
  return {
    _id: order._id,
    orderNumber: order.orderNumber ?? orderNumberOf(order._id),
    createdAt: order.createdAt,
    customerId: order.customerId,
    customerName,
    status: order.status ?? 'COMPLETED',
    total: order.total,
    itemCount: order.itemCount ?? (order.items?.length ?? null),
    paymentMethod: order.paymentMethod ?? null,
    cancellationReason: order.cancellationReason ?? null,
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
    const quantities = new Map<string, number>();
    for (const item of dto.items) {
      const productId = mongoId(item.productId);
      const quantity = (quantities.get(productId) ?? 0) + item.quantity;
      if (!Number.isSafeInteger(quantity)) throw new BadRequestException('Order quantity is too large');
      quantities.set(productId, quantity);
    }

    return this.orders.db.transaction(async session => {
      let customerName: string | undefined;
      if (customerId) {
        // Serialize checkout with customer deactivation through a write conflict.
        const customer = await this.customers.findOneAndUpdate(
          { _id: customerId, active: { $ne: false } },
          { $inc: { checkoutVersion: 1 } },
          { session, timestamps: false },
        ).select('name');
        if (!customer) {
          if (!await this.customers.exists({ _id: customerId }).session(session)) {
            throw new NotFoundException('Customer not found');
          }
          throw new ConflictException('Customer is inactive');
        }
        customerName = customer.name;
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
        items, itemCount: items.length, total: totalCents / 100, createdBy: userId,
      }], { session });
      return detail(order);
    });
  }

  async update(id: string, dto: import('./order.dto').UpdateOrderDto, userId: string) {
    const orderId = mongoId(id);
    if (dto.paymentMethod === undefined && dto.customerId === undefined && dto.items === undefined) {
      throw new BadRequestException('Provide at least one field to update');
    }
    if (dto.paymentMethod !== undefined && !paymentMethods.includes(dto.paymentMethod)) {
      throw new BadRequestException('Invalid payment method');
    }
    if (dto.items !== undefined && !Array.isArray(dto.items)) {
      throw new BadRequestException('Items must be an array');
    }

    return this.orders.db.transaction(async session => {
      const order = await this.orders.findById(orderId).session(session);
      if (!order) throw new NotFoundException('Order not found');
      if (order.status === 'CANCELLED') throw new ConflictException('Cancelled orders cannot be edited');
      const orderNumber = order.orderNumber ?? orderNumberOf(order._id as Types.ObjectId);

      let customerId = order.customerId;
      let customerName = order.customerName ?? null;
      if (dto.customerId !== undefined) {
        customerId = dto.customerId ? mongoId(dto.customerId) : null;
        if (customerId) {
          const customer = await this.customers.findOneAndUpdate(
            { _id: customerId, active: { $ne: false } },
            { $inc: { checkoutVersion: 1 } },
            { session, timestamps: false },
          ).select('name');
          if (!customer) {
            if (!await this.customers.exists({ _id: customerId }).session(session)) {
              throw new NotFoundException('Customer not found');
            }
            throw new ConflictException('Customer is inactive');
          }
          customerName = customer.name;
        } else {
          customerName = null;
        }
      }

      let items = order.items.map(item => ({
        productId: item.productId, sku: item.sku, name: item.name, price: item.price,
        quantity: item.quantity, lineTotal: item.lineTotal,
      }));
      let total = order.total;
      if (dto.items !== undefined) {
        const requested = new Map<string, number>();
        for (const item of dto.items) {
          const productId = mongoId(item.productId);
          const quantity = (requested.get(productId) ?? 0) + item.quantity;
          if (!Number.isSafeInteger(quantity)) throw new BadRequestException('Order quantity is too large');
          requested.set(productId, quantity);
        }
        const previous = new Map<string, OrderLine>();
        const oldQuantities = new Map<string, number>();
        for (const item of order.items) {
          const productId = mongoId(item.productId);
          previous.set(productId, item);
          oldQuantities.set(productId, (oldQuantities.get(productId) ?? 0) + item.quantity);
        }
        const changedProducts = new Map<string, ProductSnapshot>();
        const productIds = new Set([...oldQuantities.keys(), ...requested.keys()]);
        for (const productId of productIds) {
          const difference = (requested.get(productId) ?? 0) - (oldQuantities.get(productId) ?? 0);
          if (!difference) continue;
          const changed = await this.stock.change(
            productId, -difference, difference > 0 ? 'sale' : 'adjustment', userId, session,
            difference < 0 ? `Order edit ${orderNumber}` : null,
            orderNumber,
          );
          changedProducts.set(productId, changed);
        }

        let totalCents = 0;
        items = [...requested].map(([productId, quantity]) => {
          const original = previous.get(productId);
          const changed = changedProducts.get(productId);
          if (!original && !changed) throw new BadRequestException('Unable to add order item');
          const price = original?.price ?? changed!.price;
          const sku = original?.sku ?? changed!.sku;
          const name = original?.name ?? changed!.name;
          const lineCents = Math.round(price * quantity * 100);
          totalCents += lineCents;
          if (!Number.isSafeInteger(totalCents)) throw new BadRequestException('Order total is too large');
          return { productId, sku, name, price, quantity, lineTotal: lineCents / 100 };
        });
        total = totalCents / 100;
      }

      await this.orders.updateOne({ _id: orderId, status: { $ne: 'CANCELLED' } }, { $set: {
        customerId, customerName, paymentMethod: dto.paymentMethod ?? order.paymentMethod,
        items, itemCount: items.length, total, updatedBy: userId,
      } }, { session, runValidators: true });
      const updated = await this.orders.findById(orderId).session(session).lean();
      if (!updated) throw new NotFoundException('Order not found');
      const names = await this.customerNames([updated]);
      return detail(updated, updated.customerName ?? names.get(updated.customerId ?? '') ?? null);
    });
  }

  async cancel(id: string, reason: string | undefined, userId: string) {
    const orderId = mongoId(id);
    return this.orders.db.transaction(async session => {
      const order = await this.orders.findById(orderId).session(session);
      if (!order) throw new NotFoundException('Order not found');
      if (order.status === 'CANCELLED') throw new ConflictException('Order is already cancelled');
      const orderNumber = order.orderNumber ?? orderNumberOf(order._id as Types.ObjectId);
      const quantities = new Map<string, number>();
      for (const item of order.items) {
        const productId = mongoId(item.productId);
        quantities.set(productId, (quantities.get(productId) ?? 0) + item.quantity);
      }
      const movementReason = reason?.trim() ? `Order cancelled: ${reason.trim()}` : `Order cancelled ${orderNumber}`;
      for (const [productId, quantity] of quantities) {
        await this.stock.change(productId, quantity, 'adjustment', userId, session, movementReason, orderNumber);
      }
      await this.orders.updateOne({ _id: orderId, status: { $ne: 'CANCELLED' } }, { $set: {
        status: 'CANCELLED', cancellationReason: reason?.trim() || null,
        cancelledBy: userId, cancelledAt: new Date(), updatedBy: userId,
      } }, { session });
      const cancelled = await this.orders.findById(orderId).session(session).lean();
      if (!cancelled) throw new NotFoundException('Order not found');
      const names = await this.customerNames([cancelled]);
      return detail(cancelled, cancelled.customerName ?? names.get(cancelled.customerId ?? '') ?? null);
    });
  }

  async findByCustomer(id: string) {
    const customerId = mongoId(id);
    const orders = await this.orders.find({
      customerId,
      $or: [{ status: { $in: ['COMPLETED', 'CANCELLED'] } }, { status: { $exists: false } }],
    })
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
    const filter: FilterQuery<Order> = {};
    const from = query.from ? dateBoundary(query.from) : undefined;
    const to = query.to ? dateBoundary(addDays(query.to, 1)) : undefined;
    if (from && to && from >= to) throw new BadRequestException('Start date must be on or before end date');
    if (from || to) filter.createdAt = { ...(from && { $gte: from }), ...(to && { $lt: to }) };
    const clauses: FilterQuery<Order>[] = [];
    if (query.status === 'COMPLETED') clauses.push({ $or: [{ status: 'COMPLETED' }, { status: { $exists: false } }] });
    if (query.status === 'CANCELLED') clauses.push({ status: 'CANCELLED' });
    if (!query.status || query.status === 'all') clauses.push({ $or: [{ status: { $in: ['COMPLETED', 'CANCELLED'] } }, { status: { $exists: false } }] });
    const numberMatches = (term: string): FilterQuery<Order>[] => {
      const match = literalSearch(term);
      return [
        { orderNumber: match },
        { orderNumber: { $exists: false }, $expr: { $regexMatch: { input: { $concat: ['SO-', { $toString: '$_id' }] }, regex: match } } },
      ];
    };
    const customerMatches = async (term: string): Promise<FilterQuery<Order>[]> => {
      const match = accentInsensitiveSearch(term);
      const ids = await this.customers.find({ name: match }).distinct('_id');
      return [{ customerName: match }, { customerId: { $in: ids.map(String) } }];
    };
    const number = query.number?.trim();
    const customer = query.customer?.trim();
    const search = query.search?.trim();
    if (number) clauses.push({ $or: numberMatches(number) });
    if (customer) clauses.push({ $or: await customerMatches(customer) });
    if (search) clauses.push({ $or: [...numberMatches(search), ...await customerMatches(search)] });
    if (clauses.length) filter.$and = clauses;
    const [orders, total] = await Promise.all([
      this.orders.find(filter).select('-items').sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      this.orders.countDocuments(filter),
    ]);
    const names = await this.customerNames(orders);
    return {
      page, limit, total, totalPages: Math.ceil(total / limit),
      items: orders.map(order => summary(order, order.customerName ?? names.get(order.customerId ?? '') ?? null)),
    };
  }

  async findOne(id: string) {
    const order = await this.orders.findOne({ _id: mongoId(id) }).lean();
    if (!order) throw new NotFoundException('Order not found');
    const names = await this.customerNames([order]);
    return detail(order, order.customerName ?? names.get(order.customerId ?? '') ?? null);
  }

}
