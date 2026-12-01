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
  ) {}

  async register(dto: RegisterDto, meta: RequestMeta): Promise<AuthResult> {
    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [{ email: dto.email }, { username: dto.username }],
      },
      select: { id: true, email: true, username: true },
    });

    if (existing) {
      throw new ConflictException(
        existing.email === dto.email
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

    return this.buildAuthResult(user, meta);
  }

  async login(dto: LoginDto, meta: RequestMeta): Promise<AuthResult> {
    const user = await this.prisma.user.findFirst({
      where: {
        OR: [{ email: dto.identifier }, { username: dto.identifier }],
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
