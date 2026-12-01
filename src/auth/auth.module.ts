import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { randomBytes } from 'node:crypto';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtGuard } from './jwt.guard';
import { User, UserSchema } from './user.schema';
import { AuthSession, AuthSessionSchema } from './session.schema';
import { OwnerGuard } from './owner.guard';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: AuthSession.name, schema: AuthSessionSchema },
    ]),
    JwtModule.register({
      secret: process.env.JWT_SECRET || randomBytes(32).toString('hex'),
      signOptions: { expiresIn: process.env.JWT_EXPIRES_IN || '1d' },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtGuard, OwnerGuard],
  exports: [AuthService, JwtGuard, OwnerGuard],
})
export class AuthModule {}
