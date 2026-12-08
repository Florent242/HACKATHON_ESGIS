import {
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { TokenType, User, UserStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'node:crypto';
import { MailService } from '../common/mail/mail.service';
import { ActivityLogService } from '../common/services/activity-log.service';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { parseDurationToSeconds } from './utils/duration';

export interface RequestMeta {
  ipAddress?: string;
  userAgent?: string;
}

export interface SafeUser {
  id: number;
  username: string;
  fullname: string;
  email: string;
  role: User['role'];
  status: UserStatus;
  school: string | null;
  profilePicture: string | null;
  bio: string | null;
  githubUrl: string | null;
  linkedinUrl: string | null;
  createdAt: Date;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  accessMaxAgeMs: number;
  refreshMaxAgeMs: number;
}

export interface AuthResult extends AuthTokens {
  user: SafeUser;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private dummyHash: string | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly mail: MailService,
    private readonly activityLog: ActivityLogService,
  ) {}

  async register(dto: RegisterDto, meta: RequestMeta): Promise<AuthResult> {
    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [
          { email: { equals: dto.email, mode: 'insensitive' } },
          { username: { equals: dto.username, mode: 'insensitive' } },
        ],
      },
      select: { id: true, email: true, username: true },
    });

    if (existing) {
      throw new ConflictException(
        existing.email.toLowerCase() === dto.email.toLowerCase()
          ? 'Un compte existe déjà avec cet email'
          : "Ce nom d'utilisateur est déjà pris",
      );
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);

    const user = await this.prisma.user.create({
      data: {
        username: dto.username,
        fullname: dto.fullname,
        email: dto.email,
        password: passwordHash,
        school: dto.school,
        specialComp: dto.specialComp,
        studyLevel: dto.studyLevel,
        number: dto.number,
      },
    });

    await this.activityLog.log(
      'user_registered',
      `Nouveau compte : ${user.username}`,
      { userId: user.id, ...meta },
    );

    return this.buildAuthResult(user, meta);
  }

  async login(dto: LoginDto, meta: RequestMeta): Promise<AuthResult> {
    const user = await this.prisma.user.findFirst({
      where: {
        OR: [
          { email: { equals: dto.identifier, mode: 'insensitive' } },
          { username: { equals: dto.identifier, mode: 'insensitive' } },
        ],
      },
    });

    const candidateHash = user?.password ?? (await this.getDummyHash());
    const passwordMatches = await bcrypt.compare(dto.password, candidateHash);

    if (!user || !passwordMatches) {
      // Message volontairement générique pour ne pas révéler l'existence du compte.
      throw new UnauthorizedException('Identifiants incorrects');
    }

    if (user.status !== UserStatus.active) {
      throw new UnauthorizedException('Ce compte est désactivé');
    }

    // Les hashes PHP ($2y$) sont compatibles bcrypt. On les réécrit en $2b$
    // au premier login réussi.
    if (user.password.startsWith('$2y$')) {
      const rehashed = await bcrypt.hash(dto.password, 12);
      await this.prisma.user.update({
        where: { id: user.id },
        data: { password: rehashed },
      });
    }

    await this.activityLog.log(
      'user_login',
      `Connexion de ${user.username}`,
      { userId: user.id, ...meta },
    );

    return this.buildAuthResult(user, meta);
  }

  async refresh(
    refreshToken: string | undefined,
    meta: RequestMeta,
  ): Promise<AuthResult> {
    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token manquant');
    }

    const tokenHash = this.hashToken(refreshToken);
    const stored = await this.prisma.userToken.findUnique({
      where: { token: tokenHash },
      include: { user: true },
    });

    if (
      !stored ||
      stored.revoked ||
      stored.type !== TokenType.remember_me ||
      stored.expiresAt.getTime() <= Date.now() ||
      stored.user.status !== UserStatus.active
    ) {
      throw new UnauthorizedException('Refresh token invalide ou expiré');
    }

    await this.prisma.userToken.update({
      where: { id: stored.id },
      data: { revoked: true, used: true },
    });

    return this.buildAuthResult(stored.user, meta);
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) {
      return;
    }

    await this.prisma.userToken.updateMany({
      where: {
        token: this.hashToken(refreshToken),
        revoked: false,
      },
      data: { revoked: true },
    });
  }

  async me(userId: number): Promise<SafeUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user || user.status !== UserStatus.active) {
      throw new UnauthorizedException('Utilisateur introuvable ou désactivé');
    }

    return this.toSafeUser(user);
  }

  async isEmailAvailable(email: string): Promise<boolean> {
    const user = await this.prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      select: { id: true },
    });
    return !user;
  }

  async isUsernameAvailable(username: string): Promise<boolean> {
    const user = await this.prisma.user.findFirst({
      where: { username: { equals: username, mode: 'insensitive' } },
      select: { id: true },
    });
    return !user;
  }

  /**
   * Envoie un lien de réinitialisation si le compte existe.
   * La réponse est volontairement identique dans tous les cas afin de ne pas
   * révéler l'existence d'un email.
   */
  async forgotPassword(email: string, meta: RequestMeta): Promise<void> {
    const user = await this.prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      select: { id: true, email: true, fullname: true, status: true },
    });

    if (!user || user.status !== UserStatus.active) {
      this.logger.debug(`Réinitialisation demandée pour un email inconnu: ${email}`);
      return;
    }

    const token = randomBytes(32).toString('base64url');
    const tokenHash = this.hashToken(token);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    await this.prisma.$transaction([
      // Un seul lien actif à la fois.
      this.prisma.userToken.updateMany({
        where: {
          userId: user.id,
          type: TokenType.password_reset,
          revoked: false,
        },
        data: { revoked: true },
      }),
      this.prisma.userToken.create({
        data: {
          userId: user.id,
          token: tokenHash,
          type: TokenType.password_reset,
          expiresAt,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
      }),
    ]);

    const appUrl = this.config.get<string>('APP_URL', 'http://localhost:3000');
    const link = `${appUrl.replace(/\/$/, '')}/reset-password?token=${encodeURIComponent(token)}`;

    await this.mail.passwordResetEmail(user.email, link, user.fullname);

    await this.activityLog.logSecurity(
      'password_reset_requested',
      user.id,
      meta,
      { email: user.email },
    );
  }

  async resetPassword(
    token: string,
    password: string,
    meta: RequestMeta,
  ): Promise<void> {
    const stored = await this.prisma.userToken.findUnique({
      where: { token: this.hashToken(token) },
      include: { user: { select: { id: true, status: true } } },
    });

    if (
      !stored ||
      stored.type !== TokenType.password_reset ||
      stored.revoked ||
      stored.used ||
      stored.expiresAt.getTime() <= Date.now() ||
      stored.user.status !== UserStatus.active
    ) {
      throw new UnauthorizedException(
        'Lien de réinitialisation invalide ou expiré',
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: stored.userId },
        data: { password: passwordHash },
      }),
      // Le lien est à usage unique.
      this.prisma.userToken.update({
        where: { id: stored.id },
        data: { used: true, revoked: true },
      }),
      // On révoque toutes les sessions existantes.
      this.prisma.userToken.updateMany({
        where: {
          userId: stored.userId,
          type: TokenType.remember_me,
          revoked: false,
        },
        data: { revoked: true },
      }),
    ]);

    await this.activityLog.logSecurity(
      'password_reset_completed',
      stored.userId,
      meta,
    );
  }

  private async buildAuthResult(
    user: User,
    meta: RequestMeta,
  ): Promise<AuthResult> {
    const accessTtl = this.config.get<string>('JWT_ACCESS_TTL', '15m');
    const refreshTtl = this.config.get<string>('JWT_REFRESH_TTL', '30d');
    const accessSeconds = parseDurationToSeconds(accessTtl);
    const refreshSeconds = parseDurationToSeconds(refreshTtl);

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
      type: 'access',
    };

    const accessToken = await this.jwt.signAsync(payload, {
      secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      expiresIn: accessSeconds,
    });

    const refreshToken = randomBytes(48).toString('base64url');

    await this.prisma.userToken.create({
      data: {
        userId: user.id,
        token: this.hashToken(refreshToken),
        type: TokenType.remember_me,
        expiresAt: new Date(Date.now() + refreshSeconds * 1000),
        userAgent: meta.userAgent,
        ipAddress: meta.ipAddress,
      },
    });

    this.logger.debug(`Tokens émis pour l'utilisateur ${user.id}`);

    return {
      accessToken,
      refreshToken,
      accessMaxAgeMs: accessSeconds * 1000,
      refreshMaxAgeMs: refreshSeconds * 1000,
      user: this.toSafeUser(user),
    };
  }

  private toSafeUser(user: User): SafeUser {
    return {
      id: user.id,
      username: user.username,
      fullname: user.fullname,
      email: user.email,
      role: user.role,
      status: user.status,
      school: user.school,
      profilePicture: user.profilePicture,
      bio: user.bio,
      githubUrl: user.githubUrl,
      linkedinUrl: user.linkedinUrl,
      createdAt: user.createdAt,
    };
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private async getDummyHash(): Promise<string> {
    if (!this.dummyHash) {
      this.dummyHash = await bcrypt.hash('mot-de-passe-invalide', 12);
    }
    return this.dummyHash;
  }
}
