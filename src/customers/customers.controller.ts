import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthenticatedUser, CurrentUser, JwtGuard } from '../auth/jwt.guard';
import { OwnerOnly } from '../auth/owner.guard';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CustomerDto, CustomerQueryDto, UpdateCustomerDto } from './customer.dto';
import { CustomersService } from './customers.service';
@ApiTags('Customers')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('customers')
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}
  @Get()
  findAll(@Query() query: CustomerQueryDto, @CurrentUser() user: AuthenticatedUser) {
    if (query.active === 'false' && user.role !== 'Owner') throw new ForbiddenException();
    return this.customersService.findAll(query.search, query.active !== 'false');
  }
  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.customersService.findOne(id, user.role === 'Owner');
  }
  @Post()
  create(@Body() dto: CustomerDto) {
    return this.customersService.create(dto);
  }
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateCustomerDto) {
    return this.customersService.update(id, dto);
  }
  @Delete(':id')
  @OwnerOnly()
  remove(@Param('id') id: string) {
    return this.customersService.remove(id);
  }
}
