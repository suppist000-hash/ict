import { BadRequestException } from '@nestjs/common';
import { isObjectIdOrHexString } from 'mongoose';

export function mongoId(id: string): string {
  if (!isObjectIdOrHexString(id)) throw new BadRequestException('Invalid ID');
  return id.toLowerCase();
}

export function isDuplicate(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
}

export function literalSearch(value: string): RegExp {
  return new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
}
