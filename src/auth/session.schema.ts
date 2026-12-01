import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema()
export class AuthSession {
  @Prop({ required: true, unique: true })
  tokenId!: string;

  @Prop({ required: true })
  userId!: string;

  @Prop({ required: true, expires: 0 })
  expiresAt!: Date;
}

export const AuthSessionSchema = SchemaFactory.createForClass(AuthSession);
