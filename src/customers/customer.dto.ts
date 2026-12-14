import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsEmail, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateIf } from 'class-validator';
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
  @Matches(/^\d+$/, { message: 'phone must contain digits only' })
  @MaxLength(40)
  phone!: string;

  @ApiPropertyOptional({ example: 'an@example.com', format: 'email' })
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toLowerCase() || null : value)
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

export class UpdateCustomerDto extends PartialType(CustomerDto, { skipNullProperties: false }) {}

export class CustomerStatusDto {
  @ApiProperty()
  @IsBoolean()
  active!: boolean;
}

export class CustomerQueryDto {
  @ApiPropertyOptional({ description: 'Partial search by name or phone', maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;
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

  @ApiPropertyOptional({ enum: ['true', 'false', 'all'], description: 'Only Owner may query inactive or all customers; omitted returns active customers' })
  @IsOptional()
  @IsIn(['true', 'false', 'all'])
  active?: 'true' | 'false' | 'all';
}
