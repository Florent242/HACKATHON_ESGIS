import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  HackathonStatus,
  Prisma,
  SubmissionStatus,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityLogService } from '../common/services/activity-log.service';
import { CreateHackathonDto } from './dto/create-hackathon.dto';
import { QueryHackathonsDto } from './dto/query-hackathons.dto';
import { UpdateHackathonDto } from './dto/update-hackathon.dto';

export interface Actor {
  id: number;
  role: UserRole;
}

const CREATOR_SELECT = {
  id: true,
  username: true,
  fullname: true,
  profilePicture: true,
} as const;

const HACKATHON_INCLUDE = {
  createdBy: { select: CREATOR_SELECT },
  _count: {
    select: {
      teams: true,
      participants: true,
      challenges: true,
      projects: true,
    },
  },
} satisfies Prisma.HackathonInclude;

const LEADERBOARD_USER_SELECT = {
  id: true,
  username: true,
  fullname: true,
  profilePicture: true,
  school: true,
} as const;

interface LeaderboardEntry {
  user: {
    id: number;
    username: string;
    fullname: string;
    profilePicture: string | null;
    school: string | null;
  };
  points: number;
  solvedChallenges: number;
  submissions: number;
}

@Injectable()
export class HackathonsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activityLog: ActivityLogService,
  ) {}

  async create(dto: CreateHackathonDto, actor: Actor) {
    this.assertDates(dto.startDate, dto.endDate);

    const hackathon = await this.prisma.hackathon.create({
      data: {
        name: dto.name,
        description: dto.description,
        startDate: dto.startDate,
        endDate: dto.endDate,
        location: dto.location,
        maxTeams: dto.maxTeams ?? 10,
        maxTeamMembers: dto.maxTeamMembers ?? 4,
        rules: dto.rules,
        prizes: dto.prizes,
        status: dto.status ?? HackathonStatus.active,
        createdById: actor.id,
      },
      include: HACKATHON_INCLUDE,
    });

    await this.activityLog.log(
      'hackathon_created',
      `Hackathon "${hackathon.name}" créé`,
      { userId: actor.id },
      { hackathonId: hackathon.id },
    );

    return hackathon;
  }

  async findAll(query: QueryHackathonsDto) {
    const where: Prisma.HackathonWhereInput = {};

    if (query.status) {
      where.status = query.status;
    }
    if (query.search) {
      where.name = { contains: query.search, mode: 'insensitive' };
    }

    const skip = (query.page - 1) * query.limit;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.hackathon.findMany({
        where,
        include: HACKATHON_INCLUDE,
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

  async findOne(id: number) {
    const hackathon = await this.prisma.hackathon.findUnique({
      where: { id },
      include: {
        ...HACKATHON_INCLUDE,
        challenges: {
          select: {
            id: true,
            title: true,
            type: true,
            points: true,
            difficulty: true,
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!hackathon) {
      throw new NotFoundException('Hackathon introuvable');
    }

    return hackathon;
  }

  async update(id: number, dto: UpdateHackathonDto, actor: Actor) {
    const existing = await this.assertCanManage(id, actor);

    const startDate = dto.startDate ?? existing.startDate;
    const endDate = dto.endDate ?? existing.endDate;
    this.assertDates(startDate, endDate);

    return this.prisma.hackathon.update({
      where: { id },
      data: {
        name: dto.name,
        description: dto.description,
        startDate: dto.startDate,
        endDate: dto.endDate,
        location: dto.location,
        maxTeams: dto.maxTeams,
        maxTeamMembers: dto.maxTeamMembers,
        rules: dto.rules,
        prizes: dto.prizes,
        status: dto.status,
      },
      include: HACKATHON_INCLUDE,
    });
  }

  async remove(id: number, actor: Actor): Promise<void> {
    await this.assertCanManage(id, actor);
    await this.prisma.hackathon.delete({ where: { id } });
  }

  async participants(id: number, actor: Actor) {
    await this.assertCanManage(id, actor);

    return this.prisma.hackathonParticipant.findMany({
      where: { hackathonId: id },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            fullname: true,
            email: true,
            school: true,
            profilePicture: true,
          },
        },
        team: { select: { id: true, name: true } },
      },
      orderBy: { joinedAt: 'asc' },
    });
  }

  async leaderboard(id: number) {
    const hackathon = await this.prisma.hackathon.findUnique({
      where: { id },
      select: { id: true, name: true },
    });

    if (!hackathon) {
      throw new NotFoundException('Hackathon introuvable');
    }

    const [solves, submissions] = await Promise.all([
      this.prisma.challengeSolve.findMany({
        where: { challenge: { hackathonId: id } },
        include: {
          user: { select: LEADERBOARD_USER_SELECT },
          challenge: { select: { id: true, points: true } },
        },
      }),
      this.prisma.challengeSubmission.findMany({
        where: {
          challenge: { hackathonId: id },
          status: SubmissionStatus.active,
        },
        include: { user: { select: LEADERBOARD_USER_SELECT } },
      }),
    ]);

    // Un même challenge peut être résolu par flag ET faire l'objet d'une
    // soumission validée. On crédite une seule fois par (utilisateur, challenge)
    // en retenant le meilleur des deux scores.
    const awards = new Map<
      string,
      { user: LeaderboardEntry['user']; points: number }
    >();

    for (const solve of solves) {
      const key = `${solve.user.id}:${solve.challenge.id}`;
      const current = awards.get(key);
      if (!current || solve.challenge.points > current.points) {
        awards.set(key, { user: solve.user, points: solve.challenge.points });
      }
    }

    for (const submission of submissions) {
      const key = `${submission.user.id}:${submission.challengeId}`;
      const current = awards.get(key);
      if (!current || submission.points > current.points) {
        awards.set(key, {
          user: submission.user,
          points: submission.points,
        });
      }
    }

    const board = new Map<number, LeaderboardEntry>();

    for (const award of awards.values()) {
      const entry = board.get(award.user.id) ?? {
        user: award.user,
        points: 0,
        solvedChallenges: 0,
        submissions: 0,
      };
      entry.points += award.points;
      board.set(award.user.id, entry);
    }

    for (const solve of solves) {
      const entry = board.get(solve.user.id);
      if (entry) {
        entry.solvedChallenges += 1;
      }
    }

    for (const submission of submissions) {
      const entry = board.get(submission.user.id);
      if (entry) {
        entry.submissions += 1;
      }
    }

    const ranking = [...board.values()]
      .sort((a, b) => b.points - a.points || a.user.username.localeCompare(b.user.username))
      .map((entry, index) => ({ rank: index + 1, ...entry }));

    return { hackathon, ranking };
  }

  private assertDates(startDate: Date, endDate: Date): void {
    if (endDate.getTime() <= startDate.getTime()) {
      throw new BadRequestException(
        'La date de fin doit être postérieure à la date de début',
      );
    }
  }

  private async assertCanManage(id: number, actor: Actor) {
    const hackathon = await this.prisma.hackathon.findUnique({
      where: { id },
      select: {
        id: true,
        createdById: true,
        startDate: true,
        endDate: true,
      },
    });

    if (!hackathon) {
      throw new NotFoundException('Hackathon introuvable');
    }

    if (actor.role !== UserRole.admin && hackathon.createdById !== actor.id) {
      throw new ForbiddenException(
        'Vous ne pouvez gérer que les hackathons que vous avez créés',
      );
    }

    return hackathon;
  }
}

export { HACKATHON_INCLUDE };
