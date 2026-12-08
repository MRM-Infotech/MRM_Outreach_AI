import {
  Controller,
  Post,
  Get,
  Body,
  ForbiddenException,
  HttpCode,
  HttpStatus,
  Request,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { AuthService } from './auth.service';
import { RegisterDto, LoginDto, VerifyOtpDto, ResendOtpDto } from './dto/auth.dto';
import { Public } from '../../common/decorators/public.decorator';
import {
  ACCESS_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  generateCsrfToken,
  getAuthCookieOptions,
  getClearCookieOptions,
  getCsrfCookieOptions,
} from '../../common/utils/cookie.util';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  private setSessionCookies(res: Response, token: string): string {
    const csrfToken = generateCsrfToken();
    res.cookie(ACCESS_COOKIE_NAME, token, getAuthCookieOptions());
    res.cookie(CSRF_COOKIE_NAME, csrfToken, getCsrfCookieOptions());
    return csrfToken;
  }

  @Public()
  @Get('csrf')
  getCsrfToken(@Res({ passthrough: true }) res: Response) {
    const csrfToken = generateCsrfToken();
    res.cookie(CSRF_COOKIE_NAME, csrfToken, getCsrfCookieOptions());
    return { csrfToken };
  }

  @Public()
  @Post('register')
  async register(@Body() dto: RegisterDto) {
    if (process.env.DISABLE_PUBLIC_REGISTER === 'true') {
      throw new ForbiddenException('Public registration is disabled for this workspace');
    }
    return this.authService.initiateRegisterOtp(dto);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginDto) {
    return this.authService.initiateLoginOtp(dto);
  }

  @Public()
  @Post('verify-otp')
  @HttpCode(HttpStatus.OK)
  async verifyOtp(
    @Body() dto: VerifyOtpDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { accessToken, ...safeSession } = await this.authService.verifyOtp(dto);
    this.setSessionCookies(res, accessToken);
    return safeSession;
  }

  @Public()
  @Post('resend-otp')
  @HttpCode(HttpStatus.OK)
  async resendOtp(@Body() dto: ResendOtpDto) {
    return this.authService.resendOtp(dto);
  }

  @Public()
  @Post('send-otp')
  @HttpCode(HttpStatus.OK)
  async sendOtp(@Body() dto: ResendOtpDto) {
    return this.authService.resendOtp(dto);
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(ACCESS_COOKIE_NAME, getClearCookieOptions());
    res.clearCookie(CSRF_COOKIE_NAME, getCsrfCookieOptions(0));
    return { success: true };
  }

  @Get('me')
  async getProfile(@Request() req: any) {
    const userId = req.auth?.userId ?? req.user?.id;
    const organizationId = req.auth?.organizationId ?? req.user?.organizationId;
    return this.authService.getProfile(userId, organizationId);
  }
}
