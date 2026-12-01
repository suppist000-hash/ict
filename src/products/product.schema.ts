import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
@Schema({ timestamps: true })
export class Product {
  @Prop({ required: true, unique: true })
  sku!: string;
  @Prop({ required: true })
  name!: string;
  @Prop({ required: true })
  category!: string;
  @Prop({ required: true, min: 0 })
  price!: number;
  @Prop({ required: true, min: 0, default: 0 })
  quantity!: number;
  @Prop({ required: true, min: 0, default: 5 })
  lowStockThreshold!: number;
  @Prop({ required: true, default: true })
  active!: boolean;
}
export const ProductSchema = SchemaFactory.createForClass(Product);
ProductSchema.index({ category: 1 }, { collation: { locale: 'en', strength: 2 } });
