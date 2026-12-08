import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  HackathonStatus,
  Prisma,
  SubmissionStatus,
  UserRole,
  UserStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  QueryAdminListDto,
  QueryAdminResourcesDto,
  QueryAdminSubmissionsDto,
} from './dto/admin-query.dto';
import { QueryAdminUsersDto } from './dto/query-admin-users.dto';

const ADMIN_USER_SELECT = {
  id: true,
  username: true,
  fullname: true,
  email: true,
  school: true,
  role: true,
  status: true,
  profilePicture: true,
  createdAt: true,
  _count: {
    select: {
      challengeSolves: true,
      challengeSubmissions: true,
      evaluations: true,
      teamMemberships: true,
    },
  },
} satisfies Prisma.UserSelect;

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async stats() {
    const now = new Date();

    const [
      users,
      activeUsers,
      hackathons,
      activeHackathons,
      teams,
      challenges,
      projects,
      submissions,
      pendingSubmissions,
      judges,
      validatedFlags,
      projectScore,
      upcoming,
      popularChallenges,
      recentActivity,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { status: UserStatus.active } }),
      this.prisma.hackathon.count(),
      this.prisma.hackathon.count({
        where: {
          status: HackathonStatus.active,
          startDate: { lte: now },
          endDate: { gte: now },
        },
      }),
      this.prisma.team.count(),
      this.prisma.challenge.count(),
      this.prisma.project.count(),
      this.prisma.challengeSubmission.count(),
      this.prisma.challengeSubmission.count({
        where: { status: SubmissionStatus.pending },
      }),
      this.prisma.user.count({ where: { role: UserRole.judge } }),
      this.prisma.validatedFlag.count(),
      this.prisma.project.aggregate({ _avg: { score: true } }),
      this.prisma.hackathon.findMany({
        where: { status: HackathonStatus.active, startDate: { gt: now } },
        select: {
          id: true,
          name: true,
          startDate: true,
          endDate: true,
          location: true,
        },
        orderBy: { startDate: 'asc' },
        take: 5,
      }),
      this.prisma.challenge.findMany({
        select: {
          id: true,
          title: true,
          points: true,
          difficulty: true,
          hackathon: { select: { id: true, name: true } },
          _count: { select: { solves: true, submissions: true } },
        },
        orderBy: { solves: { _count: 'desc' } },
        take: 5,
      }),
      this.prisma.activityLog.findMany({
        include: {
          user: { select: { id: true, username: true, fullname: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
    ]);

    return {
      users: { total: users, active: activeUsers, judges },
      hackathons: { total: hackathons, active: activeHackathons },
      teams,
      challenges,
      projects,
      submissions: { total: submissions, pending: pendingSubmissions },
      validatedFlags,
      averageProjectScore: projectScore._avg.score ?? 0,
      upcomingHackathons: upcoming,
      popularChallenges,
      recentActivity,
    };
  }

  async users(query: QueryAdminUsersDto) {
    const where: Prisma.UserWhereInput = {};

    if (query.role) {
      where.role = query.role;
    }
    if (query.status) {
      where.status = query.status;
    }
    if (query.search) {
      where.OR = [
        { username: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
        { fullname: { contains: query.search, mode: 'insensitive' } },
        { school: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const skip = (query.page - 1) * query.limit;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: ADMIN_USER_SELECT,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async updateRole(id: number, role: UserRole, actorId: number) {
    if (id === actorId) {
      throw new BadRequestException(
        'Vous ne pouvez pas modifier votre propre rôle',
      );
    }

    await this.assertUserExists(id);

    if (role !== UserRole.admin) {
      await this.assertNotLastAdmin(id);
    }

    return this.prisma.user.update({
      where: { id },
      data: { role },
      select: { id: true, username: true, email: true, role: true },
    });
  }

  async updateUserStatus(id: number, status: UserStatus, actorId: number) {
    if (id === actorId) {
      throw new BadRequestException(
        'Vous ne pouvez pas désactiver votre propre compte',
      );
    }

    await this.assertUserExists(id);

    return this.prisma.user.update({
      where: { id },
      data: { status },
      select: { id: true, username: true, email: true, status: true },
    });
  }

  async judges(query: QueryAdminListDto) {
    const where: Prisma.UserWhereInput = { role: UserRole.judge };

    if (query.search) {
      where.OR = [
        { username: { contains: query.search, mode: 'insensitive' } },
        { fullname: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const skip = (query.page - 1) * query.limit;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: {
          id: true,
          username: true,
          fullname: true,
          email: true,
          school: true,
          profilePicture: true,
          status: true,
          _count: { select: { evaluations: true } },
        },
        orderBy: { fullname: 'asc' },
        skip,
        take: query.limit,
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async hackathons(query: QueryAdminListDto) {
    const where: Prisma.HackathonWhereInput = {};

    if (query.search) {
      where.name = { contains: query.search, mode: 'insensitive' };
    }

    const skip = (query.page - 1) * query.limit;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.hackathon.findMany({
        where,
        include: {
          createdBy: {
            select: { id: true, username: true, fullname: true },
          },
          _count: {
            select: {
              teams: true,
              participants: true,
              challenges: true,
              projects: true,
            },
          },
        },
        orderBy: { startDate: 'desc' },
        skip,
        take: query.limit,
      }),
      this.prisma.hackathon.count({ where }),
    ]);

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async challenges(query: QueryAdminListDto) {
    const where: Prisma.ChallengeWhereInput = {};

    if (query.search) {
      where.title = { contains: query.search, mode: 'insensitive' };
    }

    const skip = (query.page - 1) * query.limit;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.challenge.findMany({
        where,
        include: {
          hackathon: { select: { id: true, name: true } },
          createdBy: {
            select: { id: true, username: true, fullname: true },
          },
          _count: {
            select: { submissions: true, solves: true, flags: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
      }),
      this.prisma.challenge.count({ where }),
    ]);

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async teams(query: QueryAdminListDto) {
    const where: Prisma.TeamWhereInput = {};

    if (query.search) {
      where.name = { contains: query.search, mode: 'insensitive' };
    }

    const skip = (query.page - 1) * query.limit;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.team.findMany({
        where,
        include: {
          hackathon: { select: { id: true, name: true } },
          leader: {
            select: { id: true, username: true, fullname: true },
          },
          _count: { select: { members: true, projects: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
      }),
      this.prisma.team.count({ where }),
    ]);

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async submissions(query: QueryAdminSubmissionsDto) {
    const where: Prisma.ChallengeSubmissionWhereInput = {};

    if (query.status) {
      where.status = query.status;
    }
    if (query.challengeId) {
      where.challengeId = query.challengeId;
    }
    if (query.hackathonId) {
      where.challenge = { hackathonId: query.hackathonId };
    }

    const skip = (query.page - 1) * query.limit;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.challengeSubmission.findMany({
        where,
        include: {
          user: {
            select: { id: true, username: true, fullname: true, school: true },
          },
          challenge: {
            select: {
              id: true,
              title: true,
              type: true,
              points: true,
              hackathon: { select: { id: true, name: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
      }),
      this.prisma.challengeSubmission.count({ where }),
    ]);

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async updateHackathonStatus(id: number, status: HackathonStatus) {
    await this.assertHackathonExists(id);

    return this.prisma.hackathon.update({
      where: { id },
      data: { status },
      select: { id: true, name: true, status: true },
    });
  }

  async resources(query: QueryAdminResourcesDto) {
    const where: Prisma.ResourceWhereInput = {};

    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
        { url: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.type) {
      where.type = query.type;
    }

    const skip = (query.page - 1) * query.limit;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.resource.findMany({
        where,
        include: {
          hackathon: { select: { id: true, name: true } },
          createdBy: {
            select: { id: true, username: true, fullname: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
      }),
      this.prisma.resource.count({ where }),
    ]);

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async activity(
    page: number,
    limit: number,
    userId?: number,
    level?: string,
    search?: string,
  ) {
    const where: Prisma.ActivityLogWhereInput = {};
    if (userId) {
      where.userId = userId;
    }
    if (level) {
      where.level = level;
    }
    if (search) {
      where.OR = [
        { action: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    const skip = (page - 1) * limit;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.activityLog.findMany({
        where,
        include: {
          user: { select: { id: true, username: true, fullname: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.activityLog.count({ where }),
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

  async notifications() {
    const [pendingSubmissions, pendingTeams, unreadNotifications] =
      await Promise.all([
        this.prisma.challengeSubmission.count({
          where: { status: SubmissionStatus.pending },
        }),
        this.prisma.teamAdhesion.count({ where: { status: 'pending' } }),
        this.prisma.notification.count({ where: { readStatus: false } }),
      ]);

    const recent = await this.prisma.activityLog.findMany({
      where: { level: { in: ['warning', 'error'] } },
      include: {
        user: { select: { id: true, username: true, fullname: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });

    return {
      pendingSubmissions,
      pendingTeamRequests: pendingTeams,
      unreadNotifications,
      recent,
    };
  }

  async hackathonStats(id: number) {
    const hackathon = await this.prisma.hackathon.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        status: true,
        startDate: true,
        endDate: true,
        maxTeams: true,
        maxTeamMembers: true,
      },
    });

    if (!hackathon) {
      throw new NotFoundException('Hackathon introuvable');
    }

    const [
      teams,
      participants,
      challenges,
      projects,
      submissions,
      solves,
      difficulty,
      projectScore,
    ] = await Promise.all([
      this.prisma.team.count({ where: { hackathonId: id } }),
      this.prisma.hackathonParticipant.count({ where: { hackathonId: id } }),
      this.prisma.challenge.count({ where: { hackathonId: id } }),
      this.prisma.project.count({ where: { hackathonId: id } }),
      this.prisma.challengeSubmission.count({
        where: { challenge: { hackathonId: id } },
      }),
      this.prisma.challengeSolve.count({
        where: { challenge: { hackathonId: id } },
      }),
      this.prisma.challenge.groupBy({
        by: ['difficulty'],
        where: { hackathonId: id },
        _count: { _all: true },
      }),
      this.prisma.project.aggregate({
        where: { hackathonId: id },
        _avg: { score: true },
      }),
    ]);

    return {
      hackathon,
      teams,
      participants,
      challenges,
      projects,
      submissions,
      solves,
      challengesByDifficulty: difficulty.map((row) => ({
        difficulty: row.difficulty,
        count: row._count._all,
      })),
      averageProjectScore: projectScore._avg.score ?? 0,
    };
  }

  async challengeStats(id: number) {
    const challenge = await this.prisma.challenge.findUnique({
      where: { id },
      select: {
        id: true,
        title: true,
        type: true,
        points: true,
        difficulty: true,
        hackathon: { select: { id: true, name: true } },
      },
    });

    if (!challenge) {
      throw new NotFoundException('Challenge introuvable');
    }

    const [solves, byStatus, validatedFlags, projects] = await Promise.all([
      this.prisma.challengeSolve.count({ where: { challengeId: id } }),
      this.prisma.challengeSubmission.groupBy({
        by: ['status'],
        where: { challengeId: id },
        _count: { _all: true },
      }),
      this.prisma.validatedFlag.count({
        where: { flag: { challengeId: id } },
      }),
      this.prisma.project.count({ where: { challengeId: id } }),
    ]);

    return {
      challenge,
      solves,
      validatedFlags,
      projects,
      submissionsByStatus: byStatus.map((row) => ({
        status: row.status,
        count: row._count._all,
      })),
    };
  }

  private async assertUserExists(id: number): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!user) {
      throw new NotFoundException('Utilisateur introuvable');
    }
  }

  private async assertHackathonExists(id: number): Promise<void> {
    const hackathon = await this.prisma.hackathon.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!hackathon) {
      throw new NotFoundException('Hackathon introuvable');
    }
  }

  /**
   * Empêche de retirer le dernier administrateur actif de la plateforme.
   */
  private async assertNotLastAdmin(id: number): Promise<void> {
    const target = await this.prisma.user.findUnique({
      where: { id },
      select: { role: true },
    });

    if (target?.role !== UserRole.admin) {
      return;
    }

    const remaining = await this.prisma.user.count({
      where: {
        role: UserRole.admin,
        status: UserStatus.active,
        id: { not: id },
      },
    });

    if (remaining === 0) {
      throw new BadRequestException(
        'Impossible de retirer le dernier administrateur actif',
      );
    }
  }
}
