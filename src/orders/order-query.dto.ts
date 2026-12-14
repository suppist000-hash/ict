import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class OrderQueryDto {
  @ApiPropertyOptional({ description: 'Partial order number or customer name' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  search?: string;

  @ApiPropertyOptional({ example: 'SO-' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  number?: string;

  @ApiPropertyOptional({ example: 'Nguyen Van An', description: 'Customer name' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  customer?: string;

  @ApiPropertyOptional({ enum: ['COMPLETED', 'CANCELLED', 'all'], default: 'all' })
  @IsOptional()
  @IsIn(['COMPLETED', 'CANCELLED', 'all'])
  status?: 'COMPLETED' | 'CANCELLED' | 'all';

  @ApiPropertyOptional({ example: '2026-12-01', description: 'Inclusive local date (UTC+7)' })
  @IsOptional()
  @IsString()
  from?: string;

  @ApiPropertyOptional({ example: '2026-12-31', description: 'Inclusive local date (UTC+7)' })
  @IsOptional()
  @IsString()
  to?: string;

  @ApiPropertyOptional({ default: 1, maximum: 10000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000)
  page = 1;

  @ApiPropertyOptional({ default: 20, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 20;
}
