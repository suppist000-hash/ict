import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model } from 'mongoose';
import { accentInsensitiveSearch, isDuplicate, literalSearch, mongoId } from '../common/database';
import { CategoriesService } from './categories.service';
import { categoryCollation } from './category.schema';
import { Product } from './product.schema';
import { ProductDto, ProductQueryDto, UpdateProductDto } from './product.dto';
import { StockService } from './stock.service';

export function productView<T extends Product>(product: T) {
  const lowStockAlert = product.quantity > 0 && product.quantity <= (product.lowStockThreshold ?? 5);
  const status = product.quantity <= 0 ? 'Out' : lowStockAlert ? 'Low' : 'Current';
  return { ...product, active: product.active !== false, recordStatus: product.recordStatus ?? 'ACTIVE', status, lowStockAlert };
}

@Injectable()
export class ProductsService {
  constructor(
    @InjectModel(Product.name) private readonly products: Model<Product>,
    private readonly categories: CategoriesService,
    private readonly stock: StockService,
  ) {}

  async create(dto: ProductDto, userId: string) {
    try {
      return await this.products.db.transaction(async session => {
        const category = await this.categories.lockName(dto.category, session);
        const [product] = await this.products.create([{ ...dto, category }], { session });
        if (product.quantity > 0) {
          await this.stock.record(product.id, 'in', product.quantity, userId, session, 'Opening stock');
        }
        return productView(product.toObject());
      });
    } catch (error) {
      if (isDuplicate(error)) throw new ConflictException('SKU already exists');
      throw error;
    }
  }

  async findAll(query: ProductQueryDto) {
    const filter: FilterQuery<Product> = {
      recordStatus: query.recordStatus === 'DELETED' ? 'DELETED' : { $ne: 'DELETED' },
    };
    if (query.recordStatus !== 'DELETED') filter.active = query.active === 'false' ? false : { $ne: false };
    if (query.category) filter.category = query.category;
    if (query.search?.trim()) {
      const match = accentInsensitiveSearch(query.search.trim());
      filter.$or = [{ name: match }, { sku: match }];
    }
    const threshold = { $ifNull: ['$lowStockThreshold', 5] };
    if (query.status === 'Out') filter.quantity = { $lte: 0 };
    if (query.status === 'Low') {
      filter.quantity = { $gt: 0 };
      filter.$expr = { $lte: ['$quantity', threshold] };
    }
    if (query.status === 'Current') {
      filter.quantity = { $gt: 0 };
      filter.$expr = { $gt: ['$quantity', threshold] };
    }
    const products = await this.products.find(filter).collation(categoryCollation).sort({ name: 1, _id: 1 }).lean();
    return products.map(productView);
  }

  async findOne(id: string) {
    const product = await this.products.findOne({ _id: mongoId(id), recordStatus: { $ne: 'DELETED' } }).lean();
    if (!product) throw new NotFoundException('Product not found');
    return productView(product);
  }

  async update(id: string, dto: UpdateProductDto) {
    const productId = mongoId(id);
    try {
      return await this.products.db.transaction(async session => {
        const changes = { ...dto };
        if (dto.category !== undefined) changes.category = await this.categories.lockName(dto.category, session);
        const product = await this.products.findOneAndUpdate({ _id: productId, recordStatus: { $ne: 'DELETED' } }, { $set: changes }, {
          new: true, runValidators: true, session,
        }).lean();
        if (!product) throw new NotFoundException('Product not found');
        return productView(product);
      });
    } catch (error) {
      if (isDuplicate(error)) throw new ConflictException('SKU already exists');
      throw error;
    }
  }

  async remove(id: string) {
    const product = await this.products.findOneAndUpdate(
      { _id: mongoId(id), recordStatus: { $ne: 'DELETED' } },
      { $set: { recordStatus: 'DELETED' } }, { new: true },
    ).lean();
    if (!product) throw new NotFoundException('Product not found');
    return productView(product);
  }

  async restore(id: string) {
    const product = await this.products.findOneAndUpdate(
      { _id: mongoId(id), recordStatus: 'DELETED' },
      { $set: { recordStatus: 'ACTIVE' } }, { new: true },
    ).lean();
    if (!product) throw new NotFoundException('Deleted product not found');
    return productView(product);
  }

  async activate(id: string) {
    const product = await this.products.findOneAndUpdate({ _id: mongoId(id), recordStatus: { $ne: 'DELETED' } }, { $set: { active: true } }, { new: true }).lean();
    if (!product) throw new NotFoundException('Product not found');
    return productView(product);
  }
}
