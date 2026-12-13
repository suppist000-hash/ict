import { ConflictException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { accentInsensitiveSearch, isDuplicate, literalSearch, mongoId } from '../common/database';
import { Customer } from './customer.schema';
import { CustomerDto, CustomerQueryDto, UpdateCustomerDto } from './customer.dto';
import { Order } from '../orders/order.schema';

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

  private async withWarning<T extends { _id: Types.ObjectId; phone: string }>(customer: T) {
    const duplicate = await this.customers.exists({ phone: customer.phone, _id: { $ne: customer._id } });
    return duplicate ? {
      ...customer,
      warnings: [{ code: 'DUPLICATE_PHONE', message: 'Another customer uses this phone number' }],
    } : customer;
  }

  private async assertUniqueContacts(values: { phone?: string; email?: string | null }, exceptId?: string) {
    const except = exceptId ? { _id: { $ne: exceptId } } : {};
    if (values.phone !== undefined && await this.customers.exists({ phone: values.phone, ...except })) {
      throw new ConflictException('Phone number already exists');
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
      const result = customer.toObject();
      delete result.phoneUnique;
      return await this.withWarning(result);
    } catch (error) {
      if (isDuplicate(error)) throw new ConflictException('Phone number or email already exists');
      throw error;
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
      if (changes.phoneUnique !== undefined) update.$set = { ...(update.$set as object), phoneUnique: changes.phoneUnique };
      const customer = await this.customers.findByIdAndUpdate(customerId, update, {
        new: true, runValidators: true,
      }).lean();
      if (!customer) throw new NotFoundException('Customer not found');
      return await this.withWarning(customer);
    } catch (error) {
      if (isDuplicate(error)) throw new ConflictException('Phone number or email already exists');
      throw error;
    }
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
