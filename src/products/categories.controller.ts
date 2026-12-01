import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiTags } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { JwtGuard } from '../auth/jwt.guard';
import { OwnerOnly } from '../auth/owner.guard';
import { CategoriesService } from './categories.service';

class CategoryDto {
  @ApiProperty({ example: 'Accessories', maxLength: 120 })
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;
}

@ApiTags('Categories')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  findAll() { return this.categories.findAll(); }

  @Post()
  @OwnerOnly()
  create(@Body() dto: CategoryDto) { return this.categories.create(dto.name); }

  @Patch(':id')
  @OwnerOnly()
  rename(@Param('id') id: string, @Body() dto: CategoryDto) {
    return this.categories.rename(id, dto.name);
  }

  @Delete(':id')
  @HttpCode(204)
  @OwnerOnly()
  remove(@Param('id') id: string) { return this.categories.remove(id); }
}
