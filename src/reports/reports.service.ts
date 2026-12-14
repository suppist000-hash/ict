import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { addDays, dateRange, localDate, reportTimezone } from '../common/local-date';
import { Order } from '../orders/order.schema';
import { Product } from '../products/product.schema';
import { ReportRangeDto, RevenueQueryDto, TopProductsQueryDto } from './report.dto';

type RevenueRow = { date: string; orders: number; revenue: number };
type StockGroup = { category: string; quantity: number; products: number; low: number };

function bounds(query: ReportRangeDto, days: number, today = localDate()) {
  if ((query.from === undefined) !== (query.to === undefined)) {
    throw new BadRequestException('Provide both from and to dates');
  }
  const from = query.from ?? addDays(today, 1 - days);
  const to = query.to ?? today;
  return { from, to, filter: dateRange(from, to) };
}

@Injectable()
export class ReportsService {
  constructor(
    @InjectModel(Order.name) private readonly orders: Model<Order>,
    @InjectModel(Product.name) private readonly products: Model<Product>,
  ) {}

  private stockGroups() {
    return this.products.aggregate<StockGroup>([
      { $match: { active: { $ne: false }, recordStatus: { $ne: 'DELETED' } } },
      { $group: {
        _id: '$category',
        quantity: { $sum: '$quantity' },
        products: { $sum: 1 },
        low: { $sum: { $cond: [{ $and: [
          { $gt: ['$quantity', 0] },
          { $lte: ['$quantity', { $ifNull: ['$lowStockThreshold', 5] }] },
        ] }, 1, 0] } },
      } },
      { $project: { _id: 0, category: '$_id', quantity: 1, products: 1, low: 1 } },
      { $sort: { quantity: -1, category: 1 } },
    ]).collation({ locale: 'en', strength: 2 });
  }

  private async salesSummary(today: string) {
    const range = dateRange(today, today);
    const current = { $and: [{ $gte: ['$createdAt', range.$gte] }, { $lt: ['$createdAt', range.$lt] }] };
    const [sales] = await this.orders.aggregate<{ todaySales: number; totalRevenue: number }>([
      { $match: { status: 'COMPLETED' } },
      { $group: {
        _id: null,
        todaySales: { $sum: { $cond: [current, { $toDecimal: '$total' }, 0] } },
        totalRevenue: { $sum: { $toDecimal: '$total' } },
      } },
      { $project: { _id: 0, todaySales: { $toDouble: '$todaySales' }, totalRevenue: { $toDouble: '$totalRevenue' } } },
    ]);
    return sales ?? { todaySales: 0, totalRevenue: 0 };
  }

  async dashboard(isOwner: boolean) {
    const today = localDate();
    const [groups, sales] = await Promise.all([
      this.stockGroups(),
      isOwner ? this.salesSummary(today) : Promise.resolve(undefined),
    ]);
    const common = groups.reduce((counts, group) => ({
      totalProducts: counts.totalProducts + group.products,
      lowStockItems: counts.lowStockItems + group.low,
    }), { totalProducts: 0, lowStockItems: 0 });
    return { ...common, ...sales, date: today, timezone: reportTimezone };
  }

  private revenueRows(period: RevenueQueryDto['period'], range: ReturnType<typeof dateRange>) {
    return this.orders.aggregate<RevenueRow>([
      { $match: { status: 'COMPLETED', createdAt: range } },
      { $group: {
        _id: { $dateTrunc: { date: '$createdAt', unit: period, timezone: reportTimezone, startOfWeek: 'monday' } },
        orders: { $sum: 1 }, value: { $sum: { $toDecimal: '$total' } },
      } },
      { $sort: { _id: 1 } },
      { $project: {
        _id: 0, date: { $dateToString: { date: '$_id', format: '%Y-%m-%d', timezone: reportTimezone } },
        orders: 1, revenue: { $toDouble: '$value' },
      } },
    ]);
  }

  async trend() {
    const { from, to, filter } = bounds({}, 7);
    const rows = await this.revenueRows('day', filter);
    const sales = new Map(rows.map(row => [row.date, row.revenue]));
    return {
      from, to, timezone: reportTimezone,
      points: Array.from({ length: 7 }, (_, i) => {
        const date = addDays(from, i);
        return { date, amount: sales.get(date) ?? 0 };
      }),
    };
  }

  async stockByCategory() {
    const groups = await this.stockGroups();
    const totalStock = groups.reduce((sum, item) => sum + item.quantity, 0);
    return {
      totalStock,
      categories: groups.map(({ category, quantity }) => ({
        category, quantity, share: totalStock ? quantity / totalStock : 0,
      })),
    };
  }

  async revenue(query: RevenueQueryDto) {
    const { from, to, filter } = bounds(query, 30);
    const rows = await this.revenueRows(query.period, filter);
    const totalRevenue = rows.reduce((sum, row) => sum + Math.round(row.revenue * 100), 0) / 100;
    const totalOrders = rows.reduce((sum, row) => sum + row.orders, 0);
    return { from, to, period: query.period, timezone: reportTimezone, totalRevenue, totalOrders, rows };
  }

  async topProducts(query: TopProductsQueryDto) {
    if (query.period === 'custom' && (!query.from || !query.to)) {
      throw new BadRequestException('Custom period requires both from and to');
    }
    if (query.period !== 'custom' && (query.from !== undefined || query.to !== undefined)) {
      throw new BadRequestException('Use custom period with explicit dates');
    }
    const { from, to, filter } = bounds(query, query.period === '30d' ? 30 : 7);
    const items = await this.orders.aggregate([
      { $match: { status: 'COMPLETED', createdAt: filter } },
      { $sort: { createdAt: -1, _id: -1 } },
      { $unwind: '$items' },
      { $match: { 'items.quantity': { $gt: 0 } } },
      { $group: {
        _id: { $toString: '$items.productId' },
        product: { $first: '$items.name' },
        sku: { $first: '$items.sku' },
        unitsSold: { $sum: '$items.quantity' },
        revenue: { $sum: { $ifNull: [
          { $toDecimal: '$items.lineTotal' },
          { $round: [{ $multiply: [{ $toDecimal: '$items.price' }, '$items.quantity'] }, 2] },
        ] } },
      } },
      { $sort: { unitsSold: -1, revenue: -1, _id: 1 } },
      { $limit: 5 },
      { $project: { _id: 0, productId: '$_id', product: 1, sku: 1, unitsSold: 1, revenue: { $toDouble: '$revenue' } } },
    ]);
    return { from, to, timezone: reportTimezone, items };
  }
}
