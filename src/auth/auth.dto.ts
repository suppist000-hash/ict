import { Transform } from 'class-transformer';
import { IsEmail, IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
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
  password!: string;
}
export class LoginDto {
  @ApiProperty({ example: 'owner@example.com', format: 'email' })
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toLowerCase() : value)
  @IsEmail()
  email!: string;
  @ApiProperty({ example: 'secret123', format: 'password' })
  @IsString()
  password!: string;
}
