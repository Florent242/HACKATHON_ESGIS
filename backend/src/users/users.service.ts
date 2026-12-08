import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { User, UserRole, UserStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateUserDto } from './dto/update-user.dto';

const SAFE_USER_SELECT = {
  id: true,
  username: true,
  fullname: true,
  email: true,
  school: true,
  specialComp: true,
  studyLevel: true,
  number: true,
  role: true,
  profilePicture: true,
  bio: true,
  githubUrl: true,
  linkedinUrl: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} as const;

export type PublicUser = Pick<
  User,
  | 'id'
  | 'username'
  | 'fullname'
  | 'email'
  | 'school'
  | 'specialComp'
  | 'studyLevel'
  | 'number'
  | 'role'
  | 'profilePicture'
  | 'bio'
  | 'githubUrl'
  | 'linkedinUrl'
  | 'status'
  | 'createdAt'
  | 'updatedAt'
>;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findMe(userId: number): Promise<PublicUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: SAFE_USER_SELECT,
    });

    if (!user) {
      throw new NotFoundException('Utilisateur introuvable');
    }

    return user;
  }

  async findOne(
    id: number,
    requester: { id: number; role: UserRole },
  ): Promise<PublicUser> {
    if (requester.id !== id && requester.role !== UserRole.admin) {
      throw new ForbiddenException(
        'Vous ne pouvez consulter que votre propre profil',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id },
      select: SAFE_USER_SELECT,
    });

    if (!user) {
      throw new NotFoundException('Utilisateur introuvable');
    }

    return user;
  }

  async findAll(page: number, limit: number) {
    const skip = (page - 1) * limit;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        select: SAFE_USER_SELECT,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.user.count(),
    ]);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async updateMe(userId: number, dto: UpdateUserDto): Promise<PublicUser> {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        fullname: dto.fullname,
        school: dto.school,
        specialComp: dto.specialComp,
        studyLevel: dto.studyLevel,
        number: dto.number,
        bio: dto.bio,
        githubUrl: dto.githubUrl,
        linkedinUrl: dto.linkedinUrl,
        profilePicture: dto.profilePicture,
      },
      select: SAFE_USER_SELECT,
    });

    return user;
  }

  async setStatus(id: number, status: UserStatus): Promise<PublicUser> {
    return this.prisma.user.update({
      where: { id },
      data: { status },
      select: SAFE_USER_SELECT,
    });
  }
}
