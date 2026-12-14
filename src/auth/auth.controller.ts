import { Body, Controller, Delete, Get, Header, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AllowTemporaryPassword, AuthenticatedUser, CurrentUser, JwtGuard } from './jwt.guard';
import { OwnerOnly } from './owner.guard';
import { AuthService } from './auth.service';
import { ChangePasswordDto, CreateStaffDto, LoginDto, RegisterDto, ResetStaffPasswordDto } from './auth.dto';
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
  @Header('Cache-Control', 'no-store')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }
  @Post('staff')
  @ApiBearerAuth()
  @OwnerOnly()
  @UseGuards(JwtGuard)
  createStaff(@Body() dto: CreateStaffDto) {
    return this.authService.createStaff(dto);
  }
  @Get('staff')
  @ApiBearerAuth()
  @OwnerOnly()
  @UseGuards(JwtGuard)
  staff() {
    return this.authService.listStaff();
  }
  @Delete('staff/:id')
  @ApiOperation({ summary: 'Permanently delete a staff account and its active sessions' })
  @HttpCode(204)
  @ApiBearerAuth()
  @OwnerOnly()
  @UseGuards(JwtGuard)
  deleteStaff(@Param('id') id: string) {
    return this.authService.deleteStaff(id);
  }
  @Post('staff/:id/deactivate')
  @HttpCode(204)
  @ApiBearerAuth()
  @OwnerOnly()
  @UseGuards(JwtGuard)
  deactivateStaff(@Param('id') id: string) {
    return this.authService.deactivateStaff(id);
  }
  @Post('staff/:id/reset-password')
  @HttpCode(204)
  @ApiBearerAuth()
  @OwnerOnly()
  @UseGuards(JwtGuard)
  resetStaff(@Param('id') id: string, @Body() dto: ResetStaffPasswordDto) {
    return this.authService.resetStaffPassword(id, dto.temporaryPassword);
  }
  @Post('change-password')
  @HttpCode(204)
  @ApiBearerAuth()
  @UseGuards(JwtGuard)
  @AllowTemporaryPassword()
  changePassword(@CurrentUser() user: AuthenticatedUser, @Body() dto: ChangePasswordDto) {
    return this.authService.changePassword(user.sub, dto);
  }
  @Get('me')
  @AllowTemporaryPassword()
  @ApiBearerAuth()
  @UseGuards(JwtGuard)
  me(@CurrentUser() user: AuthenticatedUser) {
    return { id: user.sub, role: user.role, mustChangePassword: user.mustChangePassword };
  }
  @Post('logout')
  @AllowTemporaryPassword()
  @HttpCode(204)
  @ApiBearerAuth()
  @UseGuards(JwtGuard)
  logout(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.logout(user.sub, user.jti);
  }
}
