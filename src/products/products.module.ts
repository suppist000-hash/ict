import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';
import { Product, ProductSchema } from './product.schema';
import { Category, CategorySchema } from './category.schema';
import { CategoriesController } from './categories.controller';
import { CategoriesService } from './categories.service';
import { StockMovement, StockMovementSchema } from './stock-movement.schema';
import { StockService } from './stock.service';
@Module({
  imports: [
    AuthModule,
    MongooseModule.forFeature([
      { name: Product.name, schema: ProductSchema },
      { name: Category.name, schema: CategorySchema },
      { name: StockMovement.name, schema: StockMovementSchema },
    ]),
  ],
  controllers: [ProductsController, CategoriesController],
  providers: [ProductsService, CategoriesService, StockService],
  exports: [StockService],
})
export class ProductsModule {}
