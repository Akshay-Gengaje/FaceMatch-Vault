import {
  Controller,
  Post,
  Body,
  Get,
  HttpCode,
  HttpStatus,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { SendOtpDto } from './dto/send-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { CompanyLoginDto } from './dto/company-login.dto';
import { PhotographerLoginDto } from './dto/photographer-login.dto';
import { PhotographerRegisterDto } from './dto/photographer-register.dto';
import { LogoutDto } from './dto/logout.dto';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  // ─── Google OAuth (temporarily disabled — use phone OTP / photographer login) ─
  @Get('google')
  googleAuthDisabled() {
    throw new ServiceUnavailableException(
      'Google sign-in is temporarily disabled. Use phone OTP or photographer login.',
    );
  }

  @Get('google/callback')
  googleCallbackDisabled() {
    throw new ServiceUnavailableException('Google sign-in is temporarily disabled.');
  }

  // ─── Phone OTP ────────────────────────────────────────────────
  @Post('otp/send')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  sendOtp(@Body() dto: SendOtpDto) {
    return this.authService.sendOtp(dto.phone);
  }

  @Post('otp/verify')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyOtp(dto.phone, dto.code);
  }

  // ─── Company / Admin Login ────────────────────────────────────
  @Post('company/login')
  @HttpCode(HttpStatus.OK)
  companyLogin(@Body() dto: CompanyLoginDto) {
    return this.authService.companyLogin(dto.email, dto.password);
  }

  // ─── Photographer sign-in / sign-up ───────────────────────────
  @Post('photographer/login')
  @HttpCode(HttpStatus.OK)
  photographerLogin(@Body() dto: PhotographerLoginDto) {
    return this.authService.photographerLogin(dto.phone, dto.password);
  }

  @Post('photographer/register')
  @HttpCode(HttpStatus.CREATED)
  photographerRegister(@Body() dto: PhotographerRegisterDto) {
    return this.authService.photographerRegister(
      dto.phone,
      dto.password,
      dto.name,
      dto.email,
    );
  }

  // ─── Token Refresh ────────────────────────────────────────────
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refreshTokens(dto.refreshToken);
  }

  // ─── Logout ───────────────────────────────────────────────────
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@Body() dto: LogoutDto) {
    return this.authService.logout(dto.refreshToken);
  }
}
