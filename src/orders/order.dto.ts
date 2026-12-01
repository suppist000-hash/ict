import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  ArrayNotEmpty,
  ArrayMaxSize,
  IsMongoId,
  IsInt,
  IsObject,
  IsOptional,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
export class ItemDto {
  @ApiProperty({ example: '507f1f77bcf86cd799439011', description: 'ID of an existing product' })
  @IsMongoId()
  productId!: string;
  @ApiProperty({ example: 2, minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  quantity!: number;
}
export class OrderDto {
  @ApiPropertyOptional({ type: String, example: '507f191e810c19729de860ea', nullable: true, description: 'Omit or set null for a walk-in customer' })
  @IsOptional()
  @IsMongoId()
  customerId?: string | null;
  @ApiProperty({ type: [ItemDto] })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => ItemDto)
  items!: ItemDto[];
}
