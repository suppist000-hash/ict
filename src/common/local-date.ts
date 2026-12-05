import { BadRequestException } from '@nestjs/common';

export const reportTimezone = 'Asia/Ho_Chi_Minh';
const dayMilliseconds = 86_400_000;
const dateFormat = new Intl.DateTimeFormat('sv-SE', {
  timeZone: reportTimezone, year: 'numeric', month: '2-digit', day: '2-digit',
});

export function localDate(date = new Date()): string {
  return dateFormat.format(date);
}

export function dateBoundary(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new BadRequestException('Use dates in YYYY-MM-DD format');
  const date = new Date(value + 'T00:00:00+07:00');
  if (!Number.isFinite(date.getTime()) || localDate(date) !== value) throw new BadRequestException('Invalid date');
  return date;
}

export function addDays(date: string, days: number): string {
  return localDate(new Date(dateBoundary(date).getTime() + days * dayMilliseconds));
}

export function dateRange(from: string, to: string) {
  const start = dateBoundary(from);
  const end = dateBoundary(addDays(to, 1));
  if (start >= end) throw new BadRequestException('Start date must be on or before end date');
  return { $gte: start, $lt: end };
}
