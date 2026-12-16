import { ConflictException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, mongo } from 'mongoose';
import { accentInsensitiveSearch, isDuplicate, literalSearch, mongoId } from '../common/database';
import { Customer } from './customer.schema';
import { CustomerDto, CustomerQueryDto, UpdateCustomerDto } from './customer.dto';
import { Order } from '../orders/order.schema';

const duplicatePhone = { code: 'DUPLICATE_PHONE', message: 'Phone number already exists' };

function handleWriteError(error: unknown): never {
  if (isDuplicate(error) && error instanceof mongo.MongoServerError) {
    if (error.keyPattern?.phoneUnique) throw new ConflictException(duplicatePhone);
    if (error.keyPattern?.email) throw new ConflictException('Email already exists');
  }
  throw error;
}

@Injectable()
export class CustomersService implements OnModuleInit {
  constructor(
    @InjectModel(Customer.name) private readonly customers: Model<Customer>,
    @InjectModel(Order.name) private readonly orders: Model<Order>,
  ) {}

  async onModuleInit() {
    await this.customers.init();
    // The previous non-sparse index allows only one customer without email.
    const indexes = await this.customers.listIndexes();
    if (indexes.some(index => index.name === 'email_1' && index.unique && !index.sparse && index.key.email === 1)) {
      try {
        await this.customers.collection.dropIndex('email_1');
      } catch (error) {
        if (!(typeof error === 'object' && error !== null && 'code' in error && error.code === 27)) throw error;
      }
    }
  }

  async findAll(query: CustomerQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const paginated = query.page !== undefined || query.limit !== undefined;
    const filter: Record<string, unknown> = { active: { $ne: false } };
    if (query.active === 'false') filter.active = false;
    if (query.active === 'all') delete filter.active;
    if (query.search?.trim()) {
      const match = accentInsensitiveSearch(query.search.trim());
      filter.$or = [{ name: match }, { phone: match }, { email: match }];
    }
    let find = this.customers.find(filter).sort({ name: 1, _id: 1 });
    if (paginated) find = find.skip((page - 1) * limit).limit(limit);
    else if (query.search?.trim()) find = find.limit(50);
    const [items, total] = await Promise.all([
      find.lean(),
      this.customers.countDocuments(filter),
    ]);
    return paginated ? { items, total, page, limit, totalPages: Math.ceil(total / limit) } : items;
  }

  private async assertUniqueContacts(values: UpdateCustomerDto, exceptId?: string) {
    const except = exceptId ? { _id: { $ne: exceptId } } : {};
    // Older records lack phoneUnique. Its sparse unique index protects concurrent writes.
    if (values.phone && await this.customers.exists({ phone: values.phone, ...except })) {
      throw new ConflictException(duplicatePhone);
    }
    if (values.email && await this.customers.exists({ email: literalSearch(values.email), ...except })) {
      throw new ConflictException('Email already exists');
    }
  }

  async create(dto: CustomerDto) {
    try {
      const values = { ...dto, phoneUnique: dto.phone };
      if (!values.email) delete values.email;
      await this.assertUniqueContacts(values);
      const customer = await this.customers.create(values);
      return customer.toObject({ useProjection: true });
    } catch (error) {
      handleWriteError(error);
    }
  }

  async findOne(id: string, includeInactive = false) {
    const customer = await this.customers.findOne({
      _id: mongoId(id), ...(includeInactive ? {} : { active: { $ne: false } }),
    }).lean();
    if (!customer) throw new NotFoundException('Customer not found');
    return customer;
  }

  async update(id: string, dto: UpdateCustomerDto) {
    try {
      const customerId = mongoId(id);
      const changes = { ...dto, ...(dto.phone !== undefined ? { phoneUnique: dto.phone } : {}) };
      const update: Record<string, unknown> = { $set: changes };
      if (dto.email === null) {
        delete changes.email;
        update.$unset = { email: 1 };
      }
      await this.assertUniqueContacts(changes, customerId);
      const customer = await this.customers.findByIdAndUpdate(customerId, update, {
        new: true, runValidators: true,
      }).lean();
      if (!customer) throw new NotFoundException('Customer not found');
      return customer;
    } catch (error) {
      handleWriteError(error);
    }
  }

  async setActive(id: string, active: boolean) {
    const customer = await this.customers.findByIdAndUpdate(
      mongoId(id), { $set: { active } }, { new: true },
    ).lean();
    if (!customer) throw new NotFoundException('Customer not found');
    return customer;
  }

  async remove(id: string) {
    const customerId = mongoId(id);
    return this.customers.db.transaction(async session => {
      const customer = await this.customers.findByIdAndDelete(customerId, { session }).lean();
      if (!customer) throw new NotFoundException('Customer not found');
      // Preserve the customer name snapshot on old orders that predate this field.
      await this.orders.updateMany(
        { customerId, $or: [{ customerName: { $exists: false } }, { customerName: null }] },
        { $set: { customerName: customer.name } },
        { session },
      );
      return customer;
    });
  }
}
