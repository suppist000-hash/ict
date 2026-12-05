import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString } from 'class-validator';

export class ReportRangeDto {
  @ApiPropertyOptional({ example: '2026-12-01' })
  @IsOptional()
  @IsString()
  from?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @IsString()
  to?: string;
}

export class RevenueQueryDto extends ReportRangeDto {
  @ApiPropertyOptional({ enum: ['day', 'week', 'month'], default: 'day' })
  @IsIn(['day', 'week', 'month'])
  @IsOptional()
  period: 'day' | 'week' | 'month' = 'day';
}

export class TopProductsQueryDto extends ReportRangeDto {
  @ApiPropertyOptional({ enum: ['7d', '30d', 'custom'], default: '7d' })
  @IsIn(['7d', '30d', 'custom'])
  @IsOptional()
  period: '7d' | '30d' | 'custom' = '7d';
}
