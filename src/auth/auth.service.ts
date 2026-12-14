import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException, OnModuleInit, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import { isObjectIdOrHexString, Model } from 'mongoose';
import { randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { User } from './user.schema';
import { ChangePasswordDto, LoginDto, RegisterDto } from './auth.dto';
import { AuthSession } from './session.schema';
import { isDuplicate, mongoId } from '../common/database';
function deriveKey(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, (error, key) => error ? reject(error) : resolve(key));
  });
}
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
  private async passwordFields(password: string) {
    const passwordSalt = randomBytes(16).toString('hex');
    const hash = await deriveKey(password, passwordSalt);
    return { passwordSalt, passwordHash: hash.toString('hex') };
  }
  private async matches(password: string, user: Pick<User, 'passwordSalt' | 'passwordHash'> | null) {
    const hash = await deriveKey(password, user?.passwordSalt ?? 'missing-account');
    const expected = Buffer.from(user?.passwordHash ?? '', 'hex');
    return expected.length === hash.length && timingSafeEqual(hash, expected);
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
    let user;
    try {
      user = await this.users.create({
        email, name, role, initialOwner,
        mustChangePassword: role === 'Staff',
        ...await this.passwordFields(password),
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
      .select('+passwordHash +passwordSalt +credentialVersion');
    if (!user) {
      this.logger.warn('Login failed: invalid credentials');
      throw new UnauthorizedException('Invalid email or password');
    }
    const valid = await this.matches(dto.password, user);
    if (!valid) {
      this.logger.warn('Login failed: invalid credentials');
      throw new UnauthorizedException('Invalid email or password');
    }
    const sub = user._id.toString();
    const tokenId = randomUUID();
    const accessToken = await this.jwt.signAsync(
      { sub, ver: user.credentialVersion ?? 0 },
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
        mustChangePassword: user.mustChangePassword === true,
      },
    };
    this.logger.log('Login successful');
    return result;
  }
  async validateToken(token: string) {
    const { sub, jti, ver } = await this.jwt.verifyAsync<{ sub: string; jti: string; ver?: number }>(token);
    if (!isObjectIdOrHexString(sub) || typeof jti !== 'string') throw new UnauthorizedException();
    const session = await this.sessions.exists({ tokenId: jti, userId: sub, expiresAt: { $gt: new Date() } });
    const user = session && await this.users.findOne({ _id: sub, active: { $ne: false } })
      .select('role mustChangePassword +credentialVersion').lean();
    if (!user || (user.credentialVersion ?? 0) !== (ver ?? 0) || !['Owner', 'Staff'].includes(user.role)) {
      throw new UnauthorizedException();
    }
    return { sub, jti, role: user.role, mustChangePassword: user.mustChangePassword === true };
  }
  async changePassword(id: string, dto: ChangePasswordDto) {
    const user = await this.users.findOne({ _id: id, active: { $ne: false } })
      .select('+passwordHash +passwordSalt');
    if (!await this.matches(dto.currentPassword, user) || !user) {
      throw new UnauthorizedException('Current password is incorrect');
    }
    if (dto.currentPassword === dto.newPassword) throw new BadRequestException('Choose a different password');
    const fields = await this.passwordFields(dto.newPassword);
    const result = await this.users.updateOne(
      { _id: id, active: { $ne: false }, passwordHash: user.passwordHash },
      { $set: { ...fields, mustChangePassword: false }, $inc: { credentialVersion: 1 } },
    );
    if (!result.matchedCount) throw new ConflictException('Account changed. Sign in again.');
  }
  async listStaff() {
    const staff = await this.users.find({ role: 'Staff' }).select('name email active mustChangePassword').sort({ name: 1, _id: 1 }).lean();
    return staff.map(user => ({
      _id: user._id, name: user.name, email: user.email, active: user.active !== false,
      mustChangePassword: user.mustChangePassword === true,
    }));
  }
  async deactivateStaff(id: string) {
    const staffId = mongoId(id);
    await this.users.db.transaction(async session => {
      const result = await this.users.updateOne(
        { _id: staffId, role: 'Staff' }, { $set: { active: false } }, { session },
      );
      if (!result.matchedCount) throw new NotFoundException('Staff account not found');
      await this.sessions.deleteMany({ userId: staffId }, { session });
    });
  }
  async deleteStaff(id: string) {
    const staffId = mongoId(id);
    await this.users.db.transaction(async session => {
      const result = await this.users.deleteOne({ _id: staffId, role: 'Staff' }, { session });
      if (!result.deletedCount) throw new NotFoundException('Staff account not found');
      await this.sessions.deleteMany({ userId: staffId }, { session });
    });
  }
  async resetStaffPassword(id: string, password: string) {
    const fields = await this.passwordFields(password);
    const result = await this.users.updateOne(
      { _id: mongoId(id), role: 'Staff', active: { $ne: false } },
      { $set: { ...fields, mustChangePassword: true }, $inc: { credentialVersion: 1 } },
    );
    if (!result.matchedCount) throw new NotFoundException('Active staff account not found');
  }
  async logout(userId: string, tokenId: string) {
    await this.sessions.deleteOne({ userId, tokenId });
  }
}
