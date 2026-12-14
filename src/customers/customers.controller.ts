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
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CustomerDto, CustomerQueryDto, CustomerStatusDto, UpdateCustomerDto } from './customer.dto';
import { CustomersService } from './customers.service';
@ApiTags('Customers')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('customers')
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}
  @Get()
  findAll(@Query() query: CustomerQueryDto, @CurrentUser() user: AuthenticatedUser) {
    if (user.role !== 'Owner' && query.active !== undefined && query.active !== 'true') {
      throw new ForbiddenException('Only Owner can query inactive customers');
    }
    return this.customersService.findAll(query);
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
  @Patch(':id/status')
  @OwnerOnly()
  setStatus(@Param('id') id: string, @Body() dto: CustomerStatusDto) {
    return this.customersService.setActive(id, dto.active);
  }
  @Delete(':id')
  @ApiOperation({ summary: 'Permanently delete a customer profile while preserving existing orders' })
  @OwnerOnly()
  remove(@Param('id') id: string) {
    return this.customersService.remove(id);
  }
}
