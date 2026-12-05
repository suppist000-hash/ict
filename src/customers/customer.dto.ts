import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsEmail, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min, ValidateIf } from 'class-validator';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';

function trim({ value }: { value: unknown }) {
  return typeof value === 'string' ? value.trim() : value;
}

export class CustomerDto {
  @ApiProperty({ example: 'Nguyen Van An' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @ApiProperty({ example: '0901234567' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  phone!: string;

  @ApiPropertyOptional({ example: 'an@example.com', format: 'email' })
  @Transform(({ value }) => typeof value === 'string' ? value.trim() || null : value)
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsEmail()
  email?: string | null;

  @ApiPropertyOptional({ example: 'Ho Chi Minh City' })
  @Transform(trim)
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(500)
  address?: string;
}

export class UpdateCustomerDto extends PartialType(CustomerDto, { skipNullProperties: false }) {
  @ApiPropertyOptional({ description: 'Set false to deactivate or true to reactivate a customer' })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class CustomerQueryDto {
  @ApiPropertyOptional({ description: 'Partial search by name or phone', maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;
  @ApiPropertyOptional({ enum: ['true', 'false'], description: 'Only Owner can list inactive customers' })
  @IsOptional()
  @IsIn(['true', 'false'])
  active?: 'true' | 'false';

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ enum: ['true', 'false', 'all'], description: 'Optional status filter; omitted returns all customers' })
  @IsOptional()
  @IsIn(['true', 'false', 'all'])
  active?: 'true' | 'false' | 'all';
}
