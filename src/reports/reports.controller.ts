import { Controller, Get, Header, Query, StreamableFile, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthenticatedUser, CurrentUser, JwtGuard } from '../auth/jwt.guard';
import { OwnerOnly } from '../auth/owner.guard';
import { RevenueQueryDto, TopProductsQueryDto } from './report.dto';
import { ReportsService } from './reports.service';

@ApiTags('Reports')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('dashboard')
  @Header('Cache-Control', 'no-store')
  dashboard(@CurrentUser() user: AuthenticatedUser) {
    return this.reports.dashboard(user.role === 'Owner');
  }

  @Get('sales-trend')
  @Header('Cache-Control', 'no-store')
  @OwnerOnly()
  trend() {
    return this.reports.trend();
  }

  @Get('stock-by-category')
  @OwnerOnly()
  stock() {
    return this.reports.stockByCategory();
  }

  @Get('revenue')
  @Header('Cache-Control', 'no-store')
  @OwnerOnly()
  revenue(@Query() query: RevenueQueryDto) {
    return this.reports.revenue(query);
  }

  @Get('revenue.csv')
  @Header('Cache-Control', 'no-store')
  @OwnerOnly()
  async csv(@Query() query: RevenueQueryDto) {
    const report = await this.reports.revenue(query);
    const rows = report.rows.map(row => [row.date, row.orders, row.revenue.toFixed(2)].join(','));
    const body = ['Ngày bắt đầu kỳ,Số đơn,Doanh thu', ...rows,
      ['Tổng', report.totalOrders, report.totalRevenue.toFixed(2)].join(',')].join('\r\n');
    return new StreamableFile(Buffer.from('\uFEFF' + body + '\r\n', 'utf8'), {
      type: 'text/csv; charset=utf-8', disposition: 'attachment; filename="doanh-thu.csv"',
    });
  }

  @Get('top-products')
  @Header('Cache-Control', 'no-store')
  @OwnerOnly()
  top(@Query() query: TopProductsQueryDto) {
    return this.reports.topProducts(query);
  }
}
