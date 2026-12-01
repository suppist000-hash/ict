import { BadRequestException, ConflictException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ClientSession, Model } from 'mongoose';
import { isDuplicate, mongoId } from '../common/database';
import { Category, categoryCollation } from './category.schema';
import { Product } from './product.schema';

@Injectable()
export class CategoriesService implements OnModuleInit {
  constructor(
    @InjectModel(Category.name) private readonly categories: Model<Category>,
    @InjectModel(Product.name) private readonly products: Model<Product>,
  ) {}

  async onModuleInit() {
    await Promise.all([this.categories.init(), this.products.init()]);
    const names = await this.products.distinct('category').collation(categoryCollation);
    for (const name of names) {
      try {
        await this.categories.updateOne({ name }, { $setOnInsert: { name } }, {
          upsert: true, collation: categoryCollation,
        });
      } catch (error) {
        if (!isDuplicate(error)) throw error;
      }
    }
  }

  findAll() {
    return this.categories.find().collation(categoryCollation).sort({ name: 1 }).lean();
  }

  async create(name: string) {
    try {
      const category = await this.categories.create({ name });
      return { _id: category._id, name: category.name };
    } catch (error) {
      if (isDuplicate(error)) throw new ConflictException('Category name already exists');
      throw error;
    }
  }

  // Share a write lock with rename/delete so a product cannot attach to a deleted category.
  async lockName(name: string, session: ClientSession) {
    const category = await this.categories.findOneAndUpdate(
      { name }, { $inc: { revision: 1 } }, { session, collation: categoryCollation },
    );
    if (!category) throw new BadRequestException('Category does not exist');
    return category.name;
  }

  async rename(id: string, name: string) {
    try {
      return await this.categories.db.transaction(async session => {
        const previous = await this.categories.findByIdAndUpdate(
          mongoId(id), { $set: { name }, $inc: { revision: 1 } }, { session },
        );
        if (!previous) throw new NotFoundException('Category not found');
        await this.products.updateMany({ category: previous.name }, { $set: { category: name } }, {
          session, collation: categoryCollation,
        });
        return { _id: previous._id, name };
      });
    } catch (error) {
      if (isDuplicate(error)) throw new ConflictException('Category name already exists');
      throw error;
    }
  }

  remove(id: string) {
    return this.categories.db.transaction(async session => {
      const category = await this.categories.findByIdAndDelete(mongoId(id), { session });
      if (!category) throw new NotFoundException('Category not found');
      const used = await this.products.exists({ category: category.name })
        .collation(categoryCollation).session(session);
      if (used) throw new ConflictException('Category still contains products');
    });
  }
}
