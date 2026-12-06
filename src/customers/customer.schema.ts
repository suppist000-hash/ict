import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
@Schema({ timestamps: true })
export class Customer {
  @Prop({ required: true })
  name!: string;
  @Prop({ required: true })
  phone!: string;
  @Prop({ select: false })
  phoneUnique?: string;
  @Prop()
  email?: string;
  @Prop()
  address?: string;
  @Prop({ required: true, default: true })
  active!: boolean;
}
export const CustomerSchema = SchemaFactory.createForClass(Customer);
CustomerSchema.index({ email: 1 }, { name: 'customer_email_optional', unique: true, sparse: true });
CustomerSchema.index({ phone: 1 });
CustomerSchema.index({ phoneUnique: 1 }, { name: 'customer_phone_unique', unique: true, sparse: true });
