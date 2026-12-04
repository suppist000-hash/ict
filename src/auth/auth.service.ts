import { ConflictException, Injectable, Logger, OnModuleInit, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { isObjectIdOrHexString, Model } from 'mongoose';
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'crypto';
import { User } from './user.schema';
import { LoginDto, RegisterDto } from './auth.dto';
import { AuthSession } from './session.schema';
import { isDuplicate } from '../common/database';
@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectModel(User.name) private readonly users: Model<User>,
    @InjectModel(AuthSession.name) private readonly sessions: Model<AuthSession>,
    private readonly jwt: JwtService,
  ) {}
  async onModuleInit() {
    await this.users.init();
  }
  private hash(password: string, salt: string) {
    return scryptSync(password, salt, 64).toString('hex');
  }
  async register(dto: RegisterDto) {
    if (await this.users.exists({ role: 'Owner' })) {
      throw new ConflictException('Owner setup is already complete');
    }
    return this.createAccount(dto, 'Owner', true);
  }
  createStaff(dto: RegisterDto) {
    return this.createAccount(dto, 'Staff');
  }
  private async createAccount(dto: RegisterDto, role: User['role'], initialOwner?: true) {
    const { email, name, password } = dto;
    const salt = randomBytes(16).toString('hex');
    let user;
    try {
      user = await this.users.create({
        email, name, role, initialOwner,
        passwordHash: this.hash(password, salt),
        passwordSalt: salt,
      });
    } catch (error) {
      if (isDuplicate(error)) throw new ConflictException('Email or initial Owner already exists');
      throw error;
    }
    this.logger.log('User registered');
    return { _id: user._id, email: user.email, name: user.name, role: user.role };
  }
  async login(dto: LoginDto) {
    this.logger.log('Processing login');
    const user = await this.users
      .findOne({ email: new RegExp(`^${dto.email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') })
      .select('+passwordHash +passwordSalt');
    if (!user) {
      this.logger.warn('Login failed: invalid credentials');
      throw new UnauthorizedException('Invalid email or password');
    }
    const valid = timingSafeEqual(
      Buffer.from(this.hash(dto.password, user.passwordSalt), 'hex'),
      Buffer.from(user.passwordHash, 'hex'),
    );
    if (!valid) {
      this.logger.warn('Login failed: invalid credentials');
      throw new UnauthorizedException('Invalid email or password');
    }
    const sub = user._id.toString();
    const tokenId = randomUUID();
    const accessToken = await this.jwt.signAsync(
      { sub, email: user.email, role: user.role },
      { jwtid: tokenId },
    );
    const { exp } = this.jwt.decode<{ exp: number }>(accessToken);
    await this.sessions.create({ tokenId, userId: sub, expiresAt: new Date(exp * 1000) });
    const result = {
      accessToken,
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    };
    this.logger.log('Login successful');
    return result;
  }
  async validateToken(token: string) {
    const { sub, jti } = await this.jwt.verifyAsync<{ sub: string; jti: string }>(token);
    if (!isObjectIdOrHexString(sub) || typeof jti !== 'string') throw new UnauthorizedException();
    const session = await this.sessions.exists({ tokenId: jti, userId: sub, expiresAt: { $gt: new Date() } });
    const user = session && await this.users.findById(sub).select('role').lean();
    if (!user || !['Owner', 'Staff'].includes(user.role)) throw new UnauthorizedException();
    return { sub, jti, role: user.role };
  }
  async logout(userId: string, tokenId: string) {
    await this.sessions.deleteOne({ userId, tokenId });
  }
}
