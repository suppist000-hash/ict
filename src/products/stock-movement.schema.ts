import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';

@Schema({ timestamps: { createdAt: 'date', updatedAt: false } })
export class StockMovement {
  @Prop({ type: Types.ObjectId, required: true })
  productId!: Types.ObjectId;

  @Prop({ required: true, enum: ['in', 'adjustment', 'sale'] })
  type!: 'in' | 'adjustment' | 'sale';

  @Prop({ required: true })
  quantity!: number;

  @Prop({ type: String, default: null })
  reason!: string | null;

  @Prop({ required: true })
  userId!: string;

  @Prop()
  orderNumber?: string;

  date!: Date;
}

export const StockMovementSchema = SchemaFactory.createForClass(StockMovement);
StockMovementSchema.index({ productId: 1, date: -1, _id: -1 });
