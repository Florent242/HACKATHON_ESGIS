import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  SubmissionStatus,
  UserRole,
  UserStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface Actor {
  id: number;
  role: UserRole;
}

const DEV_TYPES = ['dev', 'development', 'code', 'coding', 'programming'];

const USER_SUMMARY = {
  id: true,
  username: true,
  fullname: true,
  profilePicture: true,
  school: true,
} as const;

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async assertAccess(userId: number, actor: Actor): Promise<void> {
    if (actor.id !== userId && actor.role !== UserRole.admin) {
      throw new ForbiddenException(
        'Vous ne pouvez consulter que votre propre tableau de bord',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!user) {
      throw new NotFoundException('Utilisateur introuvable');
    }
  }

  async stats(userId: number) {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [
      validatedFlags,
      devChallenges,
      ongoingDevChallenges,
      hackingChallenges,
      ongoingChallenges,
      submittedProjects,
      teams,
      points,
      recentPoints,
    ] = await Promise.all([
      this.prisma.validatedFlag.count({ where: { userId } }),
      this.prisma.challengeSubmission
        .findMany({
          where: { userId, challenge: { type: { in: DEV_TYPES } } },
          distinct: ['challengeId'],
          select: { challengeId: true },
        })
        .then((rows) => rows.length),
      this.prisma.userProgress.count({
        where: {
          userId,
          status: 'ongoing',
          challenge: { type: { in: DEV_TYPES } },
        },
      }),
      this.prisma.challengeSolve.count({ where: { userId } }),
      this.prisma.userProgress.count({
        where: { userId, status: 'ongoing' },
      }),
      this.prisma.project.count({
        where: { team: { members: { some: { userId } } } },
      }),
      this.prisma.teamMember.count({ where: { userId } }),
      this.totalPoints(userId),
      this.totalPoints(userId, sevenDaysAgo),
    ]);

    return {
      validatedFlags,
      devChallenges,
      ongoingDevChallenges,
      hackingChallenges,
      ongoingChallenges,
      submittedProjects,
      teams,
      totalPoints: points,
      pointsChange: recentPoints,
      pointsChangePercent:
        points > 0 ? Math.round((recentPoints / points) * 100) : 0,
      progressPercent: Math.min(100, Math.round((points / 1000) * 100)),
    };
  }

  async dashboard(userId: number) {
    const [stats, recentActivity] = await Promise.all([
      this.stats(userId),
      this.recentActivities(userId, 5),
    ]);

    return { stats, recentActivity };
  }

  async hackathons(userId: number) {
    return this.prisma.hackathonParticipant.findMany({
      where: { userId },
      include: {
        hackathon: {
          include: {
            createdBy: { select: USER_SUMMARY },
            _count: {
              select: { teams: true, participants: true, challenges: true },
            },
          },
        },
        team: {
          select: {
            id: true,
            name: true,
            _count: { select: { members: true } },
          },
        },
      },
      orderBy: { joinedAt: 'desc' },
    });
  }

  async currentHackathons(userId: number) {
    const now = new Date();

    return this.prisma.hackathonParticipant.findMany({
      where: {
        userId,
        hackathon: { startDate: { lte: now }, endDate: { gte: now } },
      },
      include: {
        hackathon: {
          select: {
            id: true,
            name: true,
            description: true,
            startDate: true,
            endDate: true,
            location: true,
            status: true,
          },
        },
        team: { select: { id: true, name: true } },
      },
    });
  }

  async teams(userId: number) {
    return this.prisma.teamMember.findMany({
      where: { userId },
      include: {
        team: {
          include: {
            hackathon: { select: { id: true, name: true, status: true } },
            leader: { select: USER_SUMMARY },
            _count: { select: { members: true, projects: true } },
          },
        },
      },
      orderBy: { joinedAt: 'desc' },
    });
  }

  async projects(userId: number) {
    return this.prisma.project.findMany({
      where: { team: { members: { some: { userId } } } },
      include: {
        hackathon: { select: { id: true, name: true } },
        challenge: { select: { id: true, title: true, type: true } },
        team: { select: { id: true, name: true } },
        _count: { select: { evaluations: true, attachments: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async currentChallenges(userId: number) {
    return this.prisma.userProgress.findMany({
      where: { userId, status: 'ongoing' },
      include: {
        challenge: {
          include: {
            hackathon: { select: { id: true, name: true } },
            technologies: {
              select: { technology: { select: { id: true, name: true } } },
            },
          },
        },
      },
      orderBy: { lastUpdated: 'desc' },
    });
  }

  async ongoingChallenges(userId: number) {
    return this.currentChallenges(userId);
  }

  async completedChallenges(userId: number) {
    const [solves, submissions] = await Promise.all([
      this.prisma.challengeSolve.findMany({
        where: { userId },
        include: {
          challenge: {
            include: { hackathon: { select: { id: true, name: true } } },
          },
        },
        orderBy: { solvedAt: 'desc' },
      }),
      this.prisma.challengeSubmission.findMany({
        where: { userId, status: SubmissionStatus.active },
        include: {
          challenge: {
            include: { hackathon: { select: { id: true, name: true } } },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const byChallenge = new Map<
      number,
      {
        id: number;
        title: string;
        type: string | null;
        points: number;
        difficulty: string;
        hackathon: { id: number; name: string };
        completedAt: Date;
        via: 'flag' | 'submission';
      }
    >();

    for (const solve of solves) {
      byChallenge.set(solve.challengeId, {
        ...solve.challenge,
        completedAt: solve.solvedAt,
        via: 'flag',
      });
    }

    for (const submission of submissions) {
      if (!byChallenge.has(submission.challengeId)) {
        byChallenge.set(submission.challengeId, {
          ...submission.challenge,
          completedAt: submission.createdAt,
          via: 'submission',
        });
      }
    }

    return [...byChallenge.values()].sort(
      (a, b) => b.completedAt.getTime() - a.completedAt.getTime(),
    );
  }

  async recentActivities(userId: number, limit = 10) {
    return this.prisma.activityLog.findMany({
      where: { userId },
      select: {
        id: true,
        action: true,
        description: true,
        level: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  async allActivities(userId: number, page: number, limit: number) {
    const skip = (page - 1) * limit;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.activityLog.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.activityLog.count({ where: { userId } }),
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

  async nextEvent(userId: number) {
    const now = new Date();

    const participant = await this.prisma.hackathonParticipant.findFirst({
      where: {
        userId,
        hackathon: { startDate: { gt: now } },
      },
      include: {
        hackathon: {
          select: {
            id: true,
            name: true,
            description: true,
            startDate: true,
            endDate: true,
            location: true,
          },
        },
      },
      orderBy: { hackathon: { startDate: 'asc' } },
    });

    if (participant) {
      return participant.hackathon;
    }

    return this.prisma.hackathon.findFirst({
      where: { startDate: { gt: now }, status: 'active' },
      select: {
        id: true,
        name: true,
        description: true,
        startDate: true,
        endDate: true,
        location: true,
      },
      orderBy: { startDate: 'asc' },
    });
  }

  async hackers(query: {
    page: number;
    limit: number;
    search?: string;
    school?: string;
  }) {
    const where: Prisma.UserWhereInput = { status: UserStatus.active };

    if (query.search) {
      where.OR = [
        { username: { contains: query.search, mode: 'insensitive' } },
        { fullname: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.school) {
      where.school = { contains: query.school, mode: 'insensitive' };
    }

    const skip = (query.page - 1) * query.limit;

    const [users, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: {
          ...USER_SUMMARY,
          bio: true,
          githubUrl: true,
          linkedinUrl: true,
          createdAt: true,
          _count: {
            select: {
              challengeSolves: true,
              challengeSubmissions: true,
              teamMemberships: true,
            },
          },
        },
        orderBy: { createdAt: 'asc' },
        skip,
        take: query.limit,
      }),
      this.prisma.user.count({ where }),
    ]);

    const points = await this.pointsForUsers(users.map((user) => user.id));

    const items = users
      .map((user) => ({
        ...user,
        points: points.get(user.id) ?? 0,
      }))
      .sort((a, b) => b.points - a.points || a.username.localeCompare(b.username));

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

  /**
   * Classement des hackers de la plateforme, tous hackathons confondus.
   */
  async topHackers(limit = 20) {
    const users = await this.prisma.user.findMany({
      where: { status: UserStatus.active },
      select: {
        ...USER_SUMMARY,
        _count: {
          select: { challengeSolves: true, challengeSubmissions: true },
        },
      },
      take: 500,
    });

    const points = await this.pointsForUsers(users.map((user) => user.id));

    return users
      .map((user) => ({
        ...user,
        points: points.get(user.id) ?? 0,
      }))
      .sort((a, b) => b.points - a.points || a.username.localeCompare(b.username))
      .slice(0, limit)
      .map((entry, index) => ({ rank: index + 1, ...entry }));
  }

  /**
   * Points d'un utilisateur : une seule récompense par challenge, en gardant
   * le meilleur score entre validation de flag et soumission acceptée.
   */
  async totalPoints(userId: number, since?: Date): Promise<number> {
    const points = await this.pointsForUsers([userId], since);
    return points.get(userId) ?? 0;
  }

  private async pointsForUsers(
    userIds: number[],
    since?: Date,
  ): Promise<Map<number, number>> {
    if (!userIds.length) {
      return new Map();
    }

    const dateFilter = since ? { gte: since } : undefined;

    const [solves, submissions] = await Promise.all([
      this.prisma.challengeSolve.findMany({
        where: {
          userId: { in: userIds },
          ...(dateFilter ? { solvedAt: dateFilter } : {}),
        },
        select: {
          userId: true,
          challengeId: true,
          challenge: { select: { points: true } },
        },
      }),
      this.prisma.challengeSubmission.findMany({
        where: {
          userId: { in: userIds },
          status: SubmissionStatus.active,
          ...(dateFilter ? { createdAt: dateFilter } : {}),
        },
        select: { userId: true, challengeId: true, points: true },
      }),
    ]);

    const best = new Map<string, number>();
    const award = (userId: number, challengeId: number, value: number) => {
      const key = `${userId}:${challengeId}`;
      const current = best.get(key);
      if (current === undefined || value > current) {
        best.set(key, value);
      }
    };

    for (const solve of solves) {
      award(solve.userId, solve.challengeId, solve.challenge.points);
    }
    for (const submission of submissions) {
      award(submission.userId, submission.challengeId, submission.points);
    }

    const totals = new Map<number, number>();
    for (const [key, value] of best) {
      const userId = Number(key.split(':')[0]);
      totals.set(userId, (totals.get(userId) ?? 0) + value);
    }

    return totals;
  }
}
