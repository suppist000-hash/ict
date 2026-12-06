import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty, OmitType } from '@nestjs/swagger';
export class RegisterDto {
  @ApiProperty({ example: 'owner@example.com', format: 'email' })
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toLowerCase() : value)
  @IsEmail()
  email!: string;
  @IsString()
  @ApiProperty({ example: 'Owner', minLength: 2 })
  @MinLength(2)
  name!: string;
  @IsString()
  @ApiProperty({ example: 'secret123', minLength: 6, format: 'password' })
  @MinLength(6)
  @MaxLength(256)
  password!: string;
}
export class LoginDto {
  @ApiProperty({ example: 'owner@example.com', format: 'email' })
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toLowerCase() : value)
  @IsEmail()
  email!: string;
  @ApiProperty({ example: 'secret123', format: 'password' })
  @IsString()
  @MaxLength(256)
  password!: string;
}

export class ResetStaffPasswordDto {
  @ApiProperty({ format: 'password', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(256)
  temporaryPassword!: string;
}

export class CreateStaffDto extends OmitType(RegisterDto, ['password'] as const) {
  // Retain the existing creation payload. Staff must change this password on first use.
  @ApiProperty({ format: 'password', minLength: 8, description: 'Temporary password' })
  @IsString()
  @MinLength(8)
  @MaxLength(256)
  password!: string;
}

export class ChangePasswordDto {
  @ApiProperty({ format: 'password' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(256)
  currentPassword!: string;

  @ApiProperty({ format: 'password', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(256)
  newPassword!: string;
}
