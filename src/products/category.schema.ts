import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

export const categoryCollation = { locale: 'en', strength: 2 };

@Schema()
export class Category {
  @Prop({ required: true })
  name!: string;

  @Prop({ default: 0, select: false })
  revision!: number;
}

export const CategorySchema = SchemaFactory.createForClass(Category);
CategorySchema.index({ name: 1 }, { unique: true, collation: categoryCollation });
