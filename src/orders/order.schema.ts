import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ _id: false })
export class OrderLine {
  @Prop({ required: true })
  productId!: string;
  @Prop({ required: true })
  sku!: string;
  @Prop({ required: true })
  name!: string;
  @Prop({ required: true })
  price!: number;
  @Prop({ required: true })
  quantity!: number;
  @Prop({ required: true })
  lineTotal!: number;
}

@Schema({ timestamps: true })
export class Order {
  @Prop({ type: String, default: null })
  customerId!: string | null;
  @Prop({ type: [SchemaFactory.createForClass(OrderLine)], required: true })
  items!: OrderLine[];
  @Prop({ required: true })
  total!: number;
  @Prop({ default: 'COMPLETED' })
  status!: string;
  @Prop({ required: true, unique: true, sparse: true })
  orderNumber!: string;
  @Prop({ required: true })
  createdBy!: string;
}
export const OrderSchema = SchemaFactory.createForClass(Order);
OrderSchema.index({ customerId: 1, createdAt: -1, _id: -1 });
