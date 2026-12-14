import {
  Body,
  Controller,
  Delete,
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
import { AdjustStockDto, ProductDto, ProductQueryDto, ReceiveStockDto, StockHistoryQueryDto, UpdateProductDto } from './product.dto';
import { productView, ProductsService } from './products.service';
import { StockService } from './stock.service';
@ApiTags('Products')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService, private readonly stock: StockService) {}
  @Get()
  findAll(@Query() query: ProductQueryDto) {
    return this.productsService.findAll(query);
  }
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.productsService.findOne(id);
  }
  @Post()
  @OwnerOnly()
  create(@Body() dto: ProductDto, @CurrentUser() user: AuthenticatedUser) {
    return this.productsService.create(dto, user.sub);
  }
  @Patch(':id')
  @OwnerOnly()
  update(@Param('id') id: string, @Body() dto: UpdateProductDto) {
    return this.productsService.update(id, dto);
  }
  @Delete(':id')
  @OwnerOnly()
  @ApiOperation({ summary: 'Soft-delete a product while keeping its stock movement history' })
  remove(@Param('id') id: string) {
    return this.productsService.remove(id);
  }
  @Patch(':id/restore')
  @OwnerOnly()
  @ApiOperation({ summary: 'Restore a soft-deleted product' })
  restore(@Param('id') id: string) {
    return this.productsService.restore(id);
  }
  @Patch(':id/activate')
  @OwnerOnly()
  @ApiOperation({ summary: 'Reactivate a product' })
  activate(@Param('id') id: string) {
    return this.productsService.activate(id);
  }
  @Post(':id/stock/receive')
  async receive(@Param('id') id: string, @Body() dto: ReceiveStockDto, @CurrentUser() user: AuthenticatedUser) {
    return productView((await this.stock.receive(id, dto.quantity, user.sub)).toObject());
  }
  @Post(':id/stock/adjust')
  @OwnerOnly()
  async adjust(@Param('id') id: string, @Body() dto: AdjustStockDto, @CurrentUser() user: AuthenticatedUser) {
    return productView((await this.stock.adjust(id, dto.quantity, dto.reason, user.sub)).toObject());
  }
  @Get(':id/stock/movements')
  @OwnerOnly()
  history(@Param('id') id: string, @Query() query: StockHistoryQueryDto) {
    return this.stock.history(id, query.from, query.to);
  }
}
