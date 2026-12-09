import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthResult, AuthService } from './auth.service';
import { CheckEmailDto } from './dto/check-email.dto';
import { CheckUsernameDto } from './dto/check-username.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ResendVerificationDto } from './dto/resend-verification.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

const REFRESH_COOKIE = 'refresh_token';
const ACCESS_COOKIE = 'access_token';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Post('register')
  @ApiOperation({ summary: 'Créer un compte participant' })
  @ApiResponse({
    status: 201,
    description: 'Compte créé, email de vérification envoyé',
  })
  @ApiResponse({ status: 409, description: 'Email ou username déjà utilisé' })
  async register(@Body() dto: RegisterDto, @Req() req: Request) {
    const result = await this.authService.register(dto, this.metaFrom(req));

    return {
      success: true,
      user: result.user,
      requiresEmailVerification: result.requiresEmailVerification,
      message:
        'Compte créé. Vérifiez votre adresse email pour activer votre compte.',
    };
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Vérifier une adresse email avec un token' })
  @ApiResponse({ status: 200, description: 'Adresse email vérifiée' })
  @ApiResponse({ status: 401, description: 'Lien invalide ou expiré' })
  async verifyEmail(@Body() dto: VerifyEmailDto, @Req() req: Request) {
    await this.authService.verifyEmail(dto.token, this.metaFrom(req));

    return {
      success: true,
      message: 'Adresse email vérifiée. Vous pouvez maintenant vous connecter.',
    };
  }

  @Post('resend-verification')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: "Renvoyer l'email de vérification" })
  async resendVerification(
    @Body() dto: ResendVerificationDto,
    @Req() req: Request,
  ) {
    await this.authService.resendVerification(dto.email, this.metaFrom(req));

    return {
      success: true,
      message:
        'Si un compte non vérifié correspond à cet email, un nouveau lien vient d’être envoyé.',
    };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Se connecter avec un email ou un username' })
  @ApiResponse({ status: 200, description: 'Connexion réussie' })
  @ApiResponse({ status: 401, description: 'Identifiants incorrects' })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(dto, this.metaFrom(req));
    this.setAuthCookies(res, result);

    return {
      success: true,
      user: result.user,
      accessToken: result.accessToken,
    };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Renouveler les tokens avec le refresh token' })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.refresh(
      req.cookies?.[REFRESH_COOKIE],
      this.metaFrom(req),
    );
    this.setAuthCookies(res, result);

    return { success: true, user: result.user };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Révoquer le refresh token et supprimer les cookies' })
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.authService.logout(req.cookies?.[REFRESH_COOKIE]);
    this.clearAuthCookies(res);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Profil de l'utilisateur connecté" })
  async me(@CurrentUser() user: { id: number }) {
    return {
      success: true,
      user: await this.authService.me(user.id),
    };
  }

  @Get('check')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Vérifier que la session est valide' })
  async check(@CurrentUser() user: { id: number }) {
    return {
      success: true,
      authenticated: true,
      user: await this.authService.me(user.id),
    };
  }

  @Post('check-email')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Vérifier la disponibilité d'un email" })
  async checkEmail(@Body() dto: CheckEmailDto) {
    return {
      success: true,
      available: await this.authService.isEmailAvailable(dto.email),
    };
  }

  @Post('check-username')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Vérifier la disponibilité d'un nom d'utilisateur" })
  async checkUsername(@Body() dto: CheckUsernameDto) {
    return {
      success: true,
      available: await this.authService.isUsernameAvailable(dto.username),
    };
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Demander un lien de réinitialisation par email' })
  async forgotPassword(@Body() dto: ForgotPasswordDto, @Req() req: Request) {
    await this.authService.forgotPassword(dto.email, this.metaFrom(req));

    return {
      success: true,
      message:
        'Si un compte correspond à cet email, un lien de réinitialisation vient d’être envoyé.',
    };
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Réinitialiser le mot de passe avec un token' })
  async resetPassword(@Body() dto: ResetPasswordDto, @Req() req: Request) {
    await this.authService.resetPassword(
      dto.token,
      dto.password,
      this.metaFrom(req),
    );

    return {
      success: true,
      message:
        'Mot de passe réinitialisé. Toutes les sessions existantes ont été révoquées.',
    };
  }

  private setAuthCookies(res: Response, result: AuthResult): void {
    const secure = this.config.get<boolean>('COOKIE_SECURE', false);
    const sameSite = this.config.get<'lax' | 'strict' | 'none'>(
      'COOKIE_SAMESITE',
      'lax',
    );

    res.cookie(ACCESS_COOKIE, result.accessToken, {
      httpOnly: true,
      secure,
      sameSite,
      path: '/',
      maxAge: result.accessMaxAgeMs,
    });

    res.cookie(REFRESH_COOKIE, result.refreshToken, {
      httpOnly: true,
      secure,
      sameSite,
      path: '/api/auth',
      maxAge: result.refreshMaxAgeMs,
    });
  }

  private clearAuthCookies(res: Response): void {
    const secure = this.config.get<boolean>('COOKIE_SECURE', false);
    const sameSite = this.config.get<'lax' | 'strict' | 'none'>(
      'COOKIE_SAMESITE',
      'lax',
    );

    res.clearCookie(ACCESS_COOKIE, { path: '/', secure, sameSite });
    res.clearCookie(REFRESH_COOKIE, {
      path: '/api/auth',
      secure,
      sameSite,
    });
  }

  private metaFrom(req: Request) {
    return {
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    };
  }
}
