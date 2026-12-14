import { Body, ConflictException, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthenticatedUser, CurrentUser, JwtGuard } from '../auth/jwt.guard';
import { OwnerOnly } from '../auth/owner.guard';
import { CancelOrderDto, OrderDto, UpdateOrderDto } from './order.dto';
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
  @Patch(':id')
  @OwnerOnly()
  @ApiOperation({ summary: 'Edit a completed order and adjust stock in the same transaction' })
  update(@Param('id') id: string, @Body() dto: UpdateOrderDto, @CurrentUser() user: AuthenticatedUser) {
    return this.ordersService.update(id, dto, user.sub);
  }
  @Post(':id/cancel')
  @OwnerOnly()
  @ApiOperation({ summary: 'Cancel a completed order and return its stock' })
  cancel(@Param('id') id: string, @Body() dto: CancelOrderDto, @CurrentUser() user: AuthenticatedUser) {
    return this.ordersService.cancel(id, dto.reason, user.sub);
  }
  @Get('customer/:id')
  @OwnerOnly()
  findByCustomer(@Param('id') id: string) {
    return this.ordersService.findByCustomer(id);
  }
  @Get(':id/invoice')
  async invoice(@Param('id') id: string) {
    const order = await this.ordersService.findOne(id);
    if (order.status === 'CANCELLED') throw new ConflictException('Cancelled orders cannot be invoiced');
    const { orderNumber, createdAt, paymentMethod, items, total } = order;
    return { storeName: process.env.STORE_NAME?.trim() || 'Cửa hàng ICT', orderNumber, createdAt, paymentMethod, items, total };
  }
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ordersService.findOne(id);
  }
}
