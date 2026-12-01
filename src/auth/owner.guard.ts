import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { ApiForbiddenResponse } from '@nestjs/swagger';
import { applyDecorators, UseGuards } from '@nestjs/common';
import { AuthenticatedUser } from './jwt.guard';

@Injectable()
export class OwnerGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const { user } = context.switchToHttp().getRequest<{ user: AuthenticatedUser }>();
    if (user?.role !== 'Owner') throw new ForbiddenException('Owner role required');
    return true;
  }
}

export function OwnerOnly() {
  return applyDecorators(UseGuards(OwnerGuard), ApiForbiddenResponse({ description: 'Owner role required' }));
}
