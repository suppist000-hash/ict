import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { PaymentMethod, paymentMethods } from './payment';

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
  @Prop()
  customerName?: string;
  @Prop({ type: String, enum: paymentMethods, required: true })
  paymentMethod?: PaymentMethod;
  @Prop({ type: [SchemaFactory.createForClass(OrderLine)], required: true })
  items!: OrderLine[];
  @Prop()
  itemCount?: number;
  @Prop({ required: true })
  total!: number;
  @Prop({ default: 'COMPLETED' })
  status!: string;
  @Prop({ required: true, unique: true, sparse: true })
  orderNumber!: string;
  @Prop({ required: true })
  createdBy!: string;
  @Prop()
  updatedBy?: string;
  @Prop()
  cancelledBy?: string;
  @Prop()
  cancelledAt?: Date;
  @Prop({ type: String })
  cancellationReason?: string;
  createdAt!: Date;
}
export const OrderSchema = SchemaFactory.createForClass(Order);
OrderSchema.index({ customerId: 1, createdAt: -1, _id: -1 });
OrderSchema.index({ status: 1, createdAt: -1, _id: -1 });
