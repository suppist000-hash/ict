import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthenticatedUser, CurrentUser, JwtGuard } from '../auth/jwt.guard';
import { OwnerOnly } from '../auth/owner.guard';
import { OrderDto } from './order.dto';
import { OrdersService } from './orders.service';
import { Query } from '@nestjs/common';
import { OrderQueryDto } from './order-query.dto';
@ApiTags('Orders')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}
  @Get()
  list(@Query() query: OrderQueryDto) {
    return this.ordersService.list(query);
  }
  @Post()
  create(@Body() dto: OrderDto, @CurrentUser() user: AuthenticatedUser) {
    return this.ordersService.create(dto, user.sub);
  }
  @Get('customer/:id')
  @OwnerOnly()
  findByCustomer(@Param('id') id: string) {
    return this.ordersService.findByCustomer(id);
  }
  @Get(':id/invoice')
  async invoice(@Param('id') id: string) {
    const { orderNumber, createdAt, paymentMethod, items, total } = await this.ordersService.findOne(id);
    return { storeName: process.env.STORE_NAME?.trim() || 'Cửa hàng ICT', orderNumber, createdAt, paymentMethod, items, total };
  }
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ordersService.findOne(id);
  }
}
