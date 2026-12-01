import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthenticatedUser, CurrentUser, JwtGuard } from '../auth/jwt.guard';
import { OwnerOnly } from '../auth/owner.guard';
import { OrderDto } from './order.dto';
import { OrdersService } from './orders.service';
@ApiTags('Orders')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}
  @Post()
  create(@Body() dto: OrderDto, @CurrentUser() user: AuthenticatedUser) {
    return this.ordersService.create(dto, user.sub);
  }
  @Get('customer/:id')
  @OwnerOnly()
  findByCustomer(@Param('id') id: string) {
    return this.ordersService.findByCustomer(id);
  }
}
