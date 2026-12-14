import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model } from 'mongoose';
import { mongoId } from '../common/database';
import { Product } from './product.schema';
import { maxStock } from './product.dto';
import { StockMovement } from './stock-movement.schema';

@Injectable()
export class StockService {
  constructor(
    @InjectModel(Product.name) private readonly products: Model<Product>,
    @InjectModel(StockMovement.name) private readonly movements: Model<StockMovement>,
  ) {}

  async change(
    id: string,
    quantity: number,
    type: StockMovement['type'],
    userId: string,
    session: ClientSession,
    reason: string | null = null,
    orderNumber?: string,
  ) {
    const productId = mongoId(id);
    const returningOrderStock = quantity > 0 && type === 'adjustment' && orderNumber !== undefined;
    const saleable = returningOrderStock ? {} : { recordStatus: { $ne: 'DELETED' }, active: { $ne: false } };
    const product = await this.products.findOneAndUpdate(
      {
        _id: productId,
        ...saleable,
        quantity: { $gte: Math.max(0, -quantity), $lte: maxStock - Math.max(0, quantity) },
      },
      { $inc: { quantity } },
      { new: true, session },
    );
    if (!product) {
      const current = await this.products.findById(productId).session(session).lean();
      if (!current) throw new NotFoundException('Product not found');
      if (!returningOrderStock && current.recordStatus === 'DELETED') throw new NotFoundException('Product not found');
      if (!returningOrderStock && current.active === false) throw new ConflictException('Product is inactive');
      if (quantity > 0) throw new ConflictException('Stock would exceed the maximum quantity');
      throw new ConflictException({
        message: 'Insufficient stock', productId, requestedQuantity: -quantity, availableQuantity: current.quantity,
      });
    }

    await this.record(productId, type, quantity, userId, session, reason, orderNumber);
    return product;
  }

  async record(
    productId: string, type: StockMovement['type'], quantity: number, userId: string,
    session: ClientSession, reason: string | null = null, orderNumber?: string,
  ) {
    await this.movements.create([{ productId, type, quantity, reason, userId, orderNumber }], { session });
  }

  receive(id: string, quantity: number, userId: string) {
    return this.products.db.transaction(session => this.change(id, quantity, 'in', userId, session));
  }

  adjust(id: string, quantity: number, reason: string, userId: string) {
    return this.products.db.transaction(session => this.change(id, quantity, 'adjustment', userId, session, reason));
  }

  async history(id: string, from?: string, to?: string) {
    const productId = mongoId(id);
    const start = from ? new Date(from) : undefined;
    const end = to ? new Date(to) : undefined;
    if (end && to?.length === 10) end.setUTCHours(23, 59, 59, 999);
    if (start && end && start > end) throw new BadRequestException('from must be on or before to');
    if (!await this.products.exists({ _id: productId })) throw new NotFoundException('Product not found');

    return this.movements.find({
      productId,
      ...(start || end ? { date: { ...(start && { $gte: start }), ...(end && { $lte: end }) } } : {}),
    }).sort({ date: -1, _id: -1 }).lean();
  }
}
