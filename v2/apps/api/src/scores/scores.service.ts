import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  SubmissionStatus,
  UserRole,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface Actor {
  id: number;
  role: UserRole;
}

const TEAM_USER_SELECT = {
  id: true,
  username: true,
  fullname: true,
  profilePicture: true,
  school: true,
} as const;

@Injectable()
export class ScoresService {
  constructor(private readonly prisma: PrismaService) {}

  async phases(hackathonId: number) {
    const hackathon = await this.prisma.hackathon.findUnique({
      where: { id: hackathonId },
      select: { id: true, name: true },
    });

    if (!hackathon) {
      throw new NotFoundException('Hackathon introuvable');
    }

    const phases = await this.prisma.phase.findMany({
      where: { hackathonId },
      include: {
        scores: {
          include: {
            team: {
              select: {
                id: true,
                name: true,
                _count: { select: { members: true } },
              },
            },
          },
          orderBy: { totalPoints: 'desc' },
        },
        _count: { select: { qualifications: true } },
      },
      orderBy: [{ position: 'asc' }, { start: 'asc' }],
    });

    return { hackathon, phases };
  }

  async leaderboard(hackathonId: number, phaseId?: number) {
    const hackathon = await this.prisma.hackathon.findUnique({
      where: { id: hackathonId },
      select: { id: true, name: true },
    });

    if (!hackathon) {
      throw new NotFoundException('Hackathon introuvable');
    }

    let phase: { id: number; name: string; start: Date; end: Date } | null = null;

    if (phaseId) {
      const found = await this.prisma.phase.findUnique({
        where: { id: phaseId },
        select: { id: true, name: true, start: true, end: true, hackathonId: true },
      });

      if (!found || found.hackathonId !== hackathonId) {
        throw new NotFoundException('Phase introuvable pour ce hackathon');
      }

      phase = found;
    }

    const ranking = await this.computeTeamRanking(hackathonId, phase);

    return { hackathon, phase, ranking };
  }

  async recompute(hackathonId: number, phaseId: number, actor: Actor) {
    const hackathon = await this.prisma.hackathon.findUnique({
      where: { id: hackathonId },
      select: { id: true, createdById: true },
    });

    if (!hackathon) {
      throw new NotFoundException('Hackathon introuvable');
    }

    if (
      actor.role !== UserRole.admin &&
      hackathon.createdById !== actor.id
    ) {
      throw new ForbiddenException(
        'Seul le créateur du hackathon ou un administrateur peut recalculer les scores',
      );
    }

    const phase = await this.prisma.phase.findUnique({
      where: { id: phaseId },
      select: { id: true, hackathonId: true, start: true, end: true },
    });

    if (!phase || phase.hackathonId !== hackathonId) {
      throw new NotFoundException('Phase introuvable pour ce hackathon');
    }

    const ranking = await this.computeTeamRanking(hackathonId, phase);

    await this.prisma.$transaction(
      ranking.map((entry) =>
        this.prisma.score.upsert({
          where: { teamId_phaseId: { teamId: entry.team.id, phaseId } },
          update: { totalPoints: entry.points, isActive: true },
          create: {
            teamId: entry.team.id,
            hackathonId,
            phaseId,
            totalPoints: entry.points,
          },
        }),
      ),
    );

    return { phase, ranking };
  }

  private async computeTeamRanking(
    hackathonId: number,
    phase: { id: number; start: Date; end: Date } | null,
  ) {
    const dateFilter: Prisma.DateTimeFilter | undefined = phase
      ? { gte: phase.start, lte: phase.end }
      : undefined;

    const [teams, solves, submissions] = await Promise.all([
      this.prisma.team.findMany({
        where: { hackathonId },
        select: {
          id: true,
          name: true,
          leader: { select: TEAM_USER_SELECT },
          members: {
            include: { user: { select: TEAM_USER_SELECT } },
            orderBy: { joinedAt: 'asc' },
          },
          _count: { select: { members: true } },
        },
      }),
      this.prisma.challengeSolve.findMany({
        where: {
          challenge: { hackathonId },
          ...(dateFilter ? { solvedAt: dateFilter } : {}),
        },
        select: {
          userId: true,
          challengeId: true,
          solvedAt: true,
          challenge: { select: { points: true } },
        },
      }),
      this.prisma.challengeSubmission.findMany({
        where: {
          challenge: { hackathonId },
          status: SubmissionStatus.active,
          ...(dateFilter ? { createdAt: dateFilter } : {}),
        },
        select: {
          userId: true,
          challengeId: true,
          points: true,
          createdAt: true,
        },
      }),
    ]);

    const teamOfUser = new Map<number, number>();
    for (const team of teams) {
      for (const member of team.members) {
        teamOfUser.set(member.userId, team.id);
      }
    }

    // Meilleur score par (utilisateur, challenge) pour éviter le double comptage.
    const best = new Map<string, { points: number; at: Date }>();
    const award = (
      userId: number,
      challengeId: number,
      points: number,
      at: Date,
    ) => {
      const key = `${userId}:${challengeId}`;
      const current = best.get(key);
      if (!current || points > current.points) {
        best.set(key, { points, at });
      }
    };

    for (const solve of solves) {
      award(solve.userId, solve.challengeId, solve.challenge.points, solve.solvedAt);
    }
    for (const submission of submissions) {
      award(
        submission.userId,
        submission.challengeId,
        submission.points,
        submission.createdAt,
      );
    }

    const byTeam = new Map<
      number,
      { points: number; lastSubmission: Date | null }
    >();

    for (const [key, value] of best) {
      const userId = Number(key.split(':')[0]);
      const teamId = teamOfUser.get(userId);
      if (!teamId) {
        continue;
      }

      const entry = byTeam.get(teamId) ?? {
        points: 0,
        lastSubmission: null,
      };
      entry.points += value.points;
      if (!entry.lastSubmission || value.at > entry.lastSubmission) {
        entry.lastSubmission = value.at;
      }
      byTeam.set(teamId, entry);
    }

    return teams
      .map((team) => {
        const entry = byTeam.get(team.id);
        return {
          team: {
            id: team.id,
            name: team.name,
            leader: team.leader,
            members: team.members.map((member) => member.user),
            membersCount: team._count.members,
          },
          points: entry?.points ?? 0,
          lastSubmission: entry?.lastSubmission ?? null,
        };
      })
      .sort(
        (a, b) =>
          b.points - a.points ||
          (a.lastSubmission?.getTime() ?? Number.MAX_SAFE_INTEGER) -
            (b.lastSubmission?.getTime() ?? Number.MAX_SAFE_INTEGER),
      )
      .map((entry, index) => ({ rank: index + 1, ...entry }));
  }
}
