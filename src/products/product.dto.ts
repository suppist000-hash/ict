import { IsIn, IsISO8601, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min, NotEquals, ValidateIf } from 'class-validator';
import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { productRecordStatuses } from './product.schema';

export const stockStatuses = ['Current', 'Low', 'Out'] as const;
export const maxStock = Number.MAX_SAFE_INTEGER;
export class ProductDto {
  @ApiProperty({ example: 'Keyboard' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  name!: string;
  @ApiProperty({ example: 'Accessories' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  category!: string;
  @ApiProperty({ example: 250000, minimum: 0 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Max(1_000_000_000_000)
  @Min(0)
  price!: number;
  @ApiProperty({ example: 'KB-001' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  sku!: string;
  @ApiPropertyOptional({ example: 100, minimum: 0 })
  @ValidateIf((_, value) => value !== undefined)
  @IsInt()
  @Max(maxStock)
  @Min(0)
  quantity?: number;
  @ApiPropertyOptional({ example: 10, minimum: 0 })
  @ValidateIf((_, value) => value !== undefined)
  @IsInt()
  @Max(maxStock)
  @Min(0)
  lowStockThreshold?: number;
}
export class UpdateProductDto extends PartialType(OmitType(ProductDto, ['quantity'] as const), { skipNullProperties: false }) {}

export class ProductQueryDto {
  @ApiPropertyOptional({ description: 'Search by name or SKU' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @ApiPropertyOptional({ example: 'Accessories' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  category?: string;

  @ApiPropertyOptional({ enum: stockStatuses })
  @IsOptional()
  @IsIn(stockStatuses)
  status?: typeof stockStatuses[number];

  @ApiPropertyOptional({ enum: ['true', 'false'], description: 'Defaults to active products' })
  @IsOptional()
  @IsIn(['true', 'false'])
  active?: 'true' | 'false';

  @ApiPropertyOptional({ enum: productRecordStatuses, description: 'Defaults to ACTIVE; DELETED is available to owners' })
  @IsOptional()
  @IsIn(productRecordStatuses)
  recordStatus?: typeof productRecordStatuses[number];
}

export class ReceiveStockDto {
  @ApiProperty({ example: 20, minimum: 1, type: 'integer' })
  @IsInt()
  @Min(1)
  @Max(maxStock)
  quantity!: number;
}

export class AdjustStockDto {
  @ApiProperty({ example: -2, description: 'Signed, nonzero change', type: 'integer' })
  @IsInt()
  @NotEquals(0)
  @Min(-maxStock)
  @Max(maxStock)
  quantity!: number;

  @ApiProperty({ example: 'Damaged stock' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

export class StockHistoryQueryDto {
  @ApiPropertyOptional({ example: '2026-11-01' })
  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}(?:T.+(?:Z|[+-]\d{2}:\d{2}))?$/)
  from?: string;

  @ApiPropertyOptional({ example: '2026-11-30' })
  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}(?:T.+(?:Z|[+-]\d{2}:\d{2}))?$/)
  to?: string;
}

function trim({ value }: { value: unknown }) {
  return typeof value === 'string' ? value.trim() : value;
}
