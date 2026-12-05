import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ForbiddenException,
  SetMetadata,
  createParamDecorator,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { User } from './user.schema';
import { Reflector } from '@nestjs/core';

export interface AuthenticatedUser {
  sub: string;
  role: User['role'];
  jti: string;
  mustChangePassword: boolean;
}

export const AllowTemporaryPassword = () => SetMetadata('allowTemporaryPassword', true);

export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext): AuthenticatedUser =>
    context.switchToHttp().getRequest().user,
);
@Injectable()
export class JwtGuard implements CanActivate {
  constructor(private readonly authService: AuthService, private readonly reflector: Reflector) {}
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest();
    const header = request.headers.authorization || '';
    if (!header.startsWith('Bearer '))
      throw new UnauthorizedException('Bearer token required');
    try {
      request.user = await this.authService.validateToken(header.slice(7));
    } catch {
      throw new UnauthorizedException('Invalid token');
    }
    if (request.user.mustChangePassword && !this.reflector.get('allowTemporaryPassword', context.getHandler())) {
      throw new ForbiddenException({ message: 'Change your temporary password first', code: 'PASSWORD_CHANGE_REQUIRED' });
    }
    return true;
  }
}
