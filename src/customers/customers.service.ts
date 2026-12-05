import { ConflictException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { isDuplicate, literalSearch, mongoId } from '../common/database';
import { Customer } from './customer.schema';
import { CustomerDto, CustomerQueryDto, UpdateCustomerDto } from './customer.dto';

@Injectable()
export class CustomersService implements OnModuleInit {
  constructor(
    @InjectModel(Customer.name) private readonly customers: Model<Customer>,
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
    const filter: Record<string, unknown> = {};
    if (query.active === 'false') filter.active = false;
    if (query.active === 'true') filter.active = { $ne: false };
    if (query.search?.trim()) {
      const match = literalSearch(query.search.trim());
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

  async create(dto: CustomerDto) {
    try {
      const values = { ...dto };
      if (!values.email) delete values.email;
      const customer = await this.customers.create(values);
      return await this.withWarning(customer.toObject());
    } catch (error) {
      if (isDuplicate(error)) throw new ConflictException('Customer email already exists');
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
      const customer = await this.customers.findOneAndUpdate({ _id: mongoId(id), active: { $ne: false } }, { $set: dto }, {
      const changes = { ...dto };
      const update: Record<string, unknown> = { $set: changes };
      if (dto.email === null) {
        delete changes.email;
        update.$unset = { email: 1 };
      }
      const customer = await this.customers.findByIdAndUpdate(mongoId(id), update, {
        new: true, runValidators: true,
      }).lean();
      if (!customer) throw new NotFoundException('Customer not found');
      return await this.withWarning(customer);
    } catch (error) {
      if (isDuplicate(error)) throw new ConflictException('Customer email already exists');
      throw error;
    }
  }

  async remove(id: string) {
    const customer = await this.customers.findByIdAndUpdate(mongoId(id), { $set: { active: false } }, { new: true });
    if (!customer) throw new NotFoundException('Customer not found');
    return customer;
  }

  async activate(id: string) {
    const customer = await this.customers.findByIdAndUpdate(mongoId(id), { $set: { active: true } }, { new: true });
    if (!customer) throw new NotFoundException('Customer not found');
    return customer;
  }
}
