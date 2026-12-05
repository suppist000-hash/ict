import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
@Schema({ timestamps: true })
export class User {
  @Prop({ required: true, unique: true })
  email!: string;
  @Prop({ required: true })
  name!: string;
  @Prop({ required: true, enum: ['Owner', 'Staff'], default: 'Owner' })
  role!: 'Owner' | 'Staff';
  @Prop({ type: Boolean, unique: true, sparse: true, select: false })
  initialOwner?: boolean;
  @Prop({ default: true })
  active!: boolean;
  @Prop({ default: false })
  mustChangePassword!: boolean;
  @Prop({ default: 0, select: false })
  credentialVersion!: number;
  @Prop({ required: true, select: false })
  passwordHash!: string;
  @Prop({ required: true, select: false })
  passwordSalt!: string;
}
export const UserSchema = SchemaFactory.createForClass(User);
