import { ConflictException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { isDuplicate, literalSearch, mongoId } from '../common/database';
import { Customer } from './customer.schema';
import { CustomerDto, UpdateCustomerDto } from './customer.dto';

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

  findAll(search?: string, active = true) {
    const filter = { active: active ? { $ne: false } : false };
    const term = search?.trim();
    if (!term) return this.customers.find(filter).select('_id name phone active').sort({ name: 1, _id: 1 }).lean();
    const match = literalSearch(term);
    return this.customers.find({ ...filter, $or: [{ name: match }, { phone: match }] })
      .select('_id name phone active')
      .sort({ name: 1, _id: 1 }).limit(50).lean();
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
      const customer = await this.customers.create(dto);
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
}
