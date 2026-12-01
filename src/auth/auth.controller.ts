import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthenticatedUser, CurrentUser, JwtGuard } from './jwt.guard';
import { OwnerOnly } from './owner.guard';
import { AuthService } from './auth.service';
import { LoginDto, RegisterDto } from './auth.dto';
@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}
  @Post('register')
  @ApiOperation({ summary: 'Set up the first Owner account' })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }
  @Post('staff')
  @ApiBearerAuth()
  @OwnerOnly()
  @UseGuards(JwtGuard)
  createStaff(@Body() dto: RegisterDto) {
    return this.authService.createStaff(dto);
  }
  @Get('me')
  @ApiBearerAuth()
  @UseGuards(JwtGuard)
  me(@CurrentUser() user: AuthenticatedUser) {
    return { id: user.sub, role: user.role };
  }
  @Post('logout')
  @HttpCode(204)
  @ApiBearerAuth()
  @UseGuards(JwtGuard)
  logout(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.logout(user.sub, user.jti);
  }
}
