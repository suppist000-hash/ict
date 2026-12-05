import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
@Schema({ timestamps: true })
export class Customer {
  @Prop({ required: true })
  name!: string;
  @Prop({ required: true })
  phone!: string;
  @Prop()
  email?: string;
  @Prop()
  address?: string;
  @Prop({ default: true })
  active!: boolean;
  @Prop({ select: false })
  checkoutVersion?: number;
}
export const CustomerSchema = SchemaFactory.createForClass(Customer);
CustomerSchema.index({ email: 1 }, { name: 'customer_email_optional', unique: true, sparse: true });
CustomerSchema.index({ phone: 1 });
