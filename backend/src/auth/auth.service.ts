import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import * as bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private usersService: UsersService,
    private jwtService: JwtService,
    private config: ConfigService,
  ) {}

  // ─── Google OAuth ─────────────────────────────────────────────
  async handleGoogleLogin(googleUser: {
    googleId: string;
    email: string;
    name: string;
    avatar?: string;
  }) {
    let user = await this.prisma.user.findUnique({
      where: { googleId: googleUser.googleId },
    });

    if (!user) {
      user = await this.prisma.user.findUnique({
        where: { email: googleUser.email },
      });

      if (user) {
        user = await this.prisma.user.update({
          where: { id: user.id },
          data: { googleId: googleUser.googleId, avatar: googleUser.avatar },
        });
      } else {
        user = await this.prisma.user.create({
          data: {
            googleId: googleUser.googleId,
            email: googleUser.email,
            name: googleUser.name,
            avatar: googleUser.avatar,
            role: 'guest',
          },
        });
      }
    }

    return this.generateTokens(user);
  }

  // ─── Phone / OTP ──────────────────────────────────────────────
  async sendOtp(phone: string): Promise<{ message: string }> {
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 mins

    // Clean old OTPs
    await this.prisma.otpVerification.deleteMany({ where: { phone } });

    await this.prisma.otpVerification.create({
      data: { phone, code, expiresAt },
    });

    // In production: send via Twilio
    // const client = twilio(this.config.get('TWILIO_ACCOUNT_SID'), this.config.get('TWILIO_AUTH_TOKEN'));
    // await client.messages.create({ body: `Your FaceVault OTP: ${code}`, from: this.config.get('TWILIO_PHONE_NUMBER'), to: phone });

    if (this.config.get('NODE_ENV') !== 'production') {
      console.log(`📱 OTP for ${phone}: ${code}`); // dev-only log
    }

    return { message: 'OTP sent successfully' };
  }

  async verifyOtp(phone: string, code: string) {
    const otp = await this.prisma.otpVerification.findFirst({
      where: {
        phone,
        code,
        verified: false,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!otp) throw new BadRequestException('Invalid or expired OTP');

    await this.prisma.otpVerification.update({
      where: { id: otp.id },
      data: { verified: true },
    });

    let user = await this.prisma.user.findUnique({ where: { phone } });

    if (!user) {
      user = await this.prisma.user.create({
        data: { phone, role: 'guest' },
      });
    } else if (
      user.role === 'photographer' &&
      !user.email &&
      !user.passwordHash
    ) {
      // Fix legacy OTP users incorrectly created as photographer
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: { role: 'guest' },
      });
    }

    return this.generateTokens(user);
  }

  // ─── Company / Admin Login (email/password) ───────────────────
  async companyLogin(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.role !== 'company') throw new UnauthorizedException('Invalid credentials');

    const valid = user.passwordHash
      ? await bcrypt.compare(password, user.passwordHash)
      : false;
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    return this.generateTokens(user);
  }

  // ─── Photographer (mobile + password) ───────────────────────────
  private normalizePhone(phone: string): string {
    const trimmed = phone.trim();
    const digits = trimmed.replace(/\D/g, '');
    if (!digits) return trimmed;
    if (trimmed.startsWith('+')) return `+${digits}`;
    if (digits.length === 10) return `+91${digits}`;
    return `+${digits}`;
  }

  async photographerLogin(phone: string, password: string) {
    const normalizedPhone = this.normalizePhone(phone);
    const user = await this.prisma.user.findUnique({
      where: { phone: normalizedPhone },
    });

    if (!user || user.role !== 'photographer') {
      throw new UnauthorizedException('Invalid phone number or password');
    }

    if (!user.isActive) {
      throw new UnauthorizedException(
        'Your account has been deactivated. Contact your admin.',
      );
    }

    const valid = user.passwordHash
      ? await bcrypt.compare(password, user.passwordHash)
      : false;
    if (!valid) throw new UnauthorizedException('Invalid phone number or password');

    return this.generateTokens(user);
  }

  async photographerRegister(
    phone: string,
    password: string,
    name: string,
    email?: string,
  ) {
    const normalizedPhone = this.normalizePhone(phone);
    const normalizedEmail = email?.trim().toLowerCase();

    const existingPhone = await this.prisma.user.findUnique({
      where: { phone: normalizedPhone },
    });
    if (existingPhone) {
      throw new ConflictException('This mobile number is already registered. Please sign in.');
    }

    if (normalizedEmail) {
      const existingEmail = await this.prisma.user.findUnique({
        where: { email: normalizedEmail },
      });
      if (existingEmail) {
        throw new ConflictException('This email is already in use.');
      }
    }

    const created = await this.usersService.createPhotographer({
      phone: normalizedPhone,
      email: normalizedEmail,
      password,
      name: name.trim(),
    });

    const user = await this.prisma.user.findUnique({ where: { id: created.id } });
    const tokens = await this.generateTokens(user);
    return { ...tokens, created: true as const };
  }

  // ─── Refresh Token ────────────────────────────────────────────
  async refreshTokens(refreshToken: string) {
    const tokenRecord = await this.prisma.refreshToken.findUnique({
      where: { token: refreshToken },
      include: { user: true },
    });

    if (!tokenRecord || tokenRecord.expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    // Rotate: delete old, issue new
    await this.prisma.refreshToken.delete({ where: { token: refreshToken } });

    return this.generateTokens(tokenRecord.user);
  }

  // ─── Logout ───────────────────────────────────────────────────
  async logout(refreshToken: string) {
    await this.prisma.refreshToken.deleteMany({ where: { token: refreshToken } });
    return { message: 'Logged out successfully' };
  }

  // ─── Internal Helpers ─────────────────────────────────────────
  private async generateTokens(user: any) {
    const payload = { sub: user.id, email: user.email, role: user.role };

    const accessToken = this.jwtService.sign(payload, {
      secret: this.config.get('JWT_ACCESS_SECRET'),
      expiresIn: this.config.get('JWT_ACCESS_EXPIRES_IN', '15m'),
    });

    const refreshToken = uuidv4();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    await this.prisma.refreshToken.create({
      data: { token: refreshToken, userId: user.id, expiresAt },
    });

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        phone: user.phone,
        name: user.name,
        avatar: user.avatar,
        role: user.role,
      },
    };
  }
}
