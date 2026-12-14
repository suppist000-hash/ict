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

export function accentInsensitiveSearch(value: string): RegExp {
  const groups: Record<string, string> = {
    a: 'aàáảãạăằắẳẵặâầấẩẫậ', e: 'eèéẻẽẹêềếểễệ', i: 'iìíỉĩị',
    o: 'oòóỏõọôồốổỗộơờớởỡợ', u: 'uùúủũụưừứửữự', y: 'yỳýỷỹỵ', d: 'dđ',
  };
  const pattern = value.normalize('NFD').replace(/\p{M}/gu, '').split('').map((char) => {
    const lower = char.toLowerCase();
    if (groups[lower]) return `[${groups[lower]}]`;
    return char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }).join('');
  return new RegExp(pattern, 'i');
}
