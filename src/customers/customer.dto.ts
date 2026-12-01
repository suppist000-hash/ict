import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';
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
  @Transform(trim)
  @ValidateIf((_, value) => value !== undefined)
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ example: 'Ho Chi Minh City' })
  @Transform(trim)
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  address?: string;
}

export class UpdateCustomerDto extends PartialType(CustomerDto, { skipNullProperties: false }) {}

export class CustomerQueryDto {
  @ApiPropertyOptional({ description: 'Partial search by name or phone', maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;
}
