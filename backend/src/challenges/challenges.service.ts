import {
  BadRequestException,
  ConflictException,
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
import { NotificationsService } from '../notifications/notifications.service';
import { CreateChallengeDto } from './dto/create-challenge.dto';
import { CreateFlagDto } from './dto/create-flag.dto';
import { QueryChallengesDto } from './dto/query-challenges.dto';
import { ReviewSubmissionDto } from './dto/review-submission.dto';
import { SubmitChallengeDto } from './dto/submit-challenge.dto';
import { UpdateChallengeDto } from './dto/update-challenge.dto';
import { ValidateFlagDto } from './dto/validate-flag.dto';

export interface Actor {
  id: number;
  role: UserRole;
}

const USER_SUMMARY = {
  id: true,
  username: true,
  fullname: true,
  profilePicture: true,
} as const;

const CHALLENGE_INCLUDE = {
  hackathon: {
    select: {
      id: true,
      name: true,
      startDate: true,
      endDate: true,
      status: true,
    },
  },
  technologies: {
    select: { technology: { select: { id: true, name: true } } },
  },
  flags: {
    select: { id: true, name: true, points: true, description: true },
    orderBy: { id: 'asc' as const },
  },
  _count: { select: { submissions: true, solves: true } },
} satisfies Prisma.ChallengeInclude;

@Injectable()
export class ChallengesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activityLog: ActivityLogService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(dto: CreateChallengeDto, actor: Actor) {
    const hackathon = await this.prisma.hackathon.findUnique({
      where: { id: dto.hackathonId },
      select: { id: true, createdById: true },
    });

    if (!hackathon) {
      throw new NotFoundException('Hackathon introuvable');
    }

    this.assertManager(actor, hackathon.createdById);

    const technologies = this.normalizeTechnologies(dto.technologies);

    const challenge = await this.prisma.challenge.create({
      data: {
        title: dto.title,
        type: dto.type,
        points: dto.points,
        description: dto.description,
        difficulty: dto.difficulty,
        hackathon: { connect: { id: dto.hackathonId } },
        createdBy: { connect: { id: actor.id } },
        technologies: {
          create: technologies.map((name) => ({
            technology: { connectOrCreate: { where: { name }, create: { name } } },
          })),
        },
      },
      include: CHALLENGE_INCLUDE,
    });

    await this.activityLog.log(
      'challenge_created',
      `Challenge "${challenge.title}" créé`,
      { userId: actor.id },
      { challengeId: challenge.id, hackathonId: dto.hackathonId },
    );

    return challenge;
  }

  async findAll(query: QueryChallengesDto) {
    const where: Prisma.ChallengeWhereInput = {};

    if (query.hackathonId) {
      where.hackathonId = query.hackathonId;
    }
    if (query.difficulty) {
      where.difficulty = query.difficulty;
    }
    if (query.type) {
      where.type = { contains: query.type, mode: 'insensitive' };
    }
    if (query.search) {
      where.title = { contains: query.search, mode: 'insensitive' };
    }

    const skip = (query.page - 1) * query.limit;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.challenge.findMany({
        where,
        include: CHALLENGE_INCLUDE,
        orderBy: [{ points: 'desc' }, { createdAt: 'asc' }],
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

  async findOne(id: number) {
    const challenge = await this.prisma.challenge.findUnique({
      where: { id },
      include: CHALLENGE_INCLUDE,
    });

    if (!challenge) {
      throw new NotFoundException('Challenge introuvable');
    }

    return challenge;
  }

  async update(id: number, dto: UpdateChallengeDto, actor: Actor) {
    await this.assertCanManage(id, actor);

    const technologies =
      dto.technologies !== undefined
        ? this.normalizeTechnologies(dto.technologies)
        : undefined;

    return this.prisma.challenge.update({
      where: { id },
      data: {
        title: dto.title,
        type: dto.type,
        points: dto.points,
        description: dto.description,
        difficulty: dto.difficulty,
        ...(technologies !== undefined
          ? {
              technologies: {
                deleteMany: {},
                create: technologies.map((name) => ({
                  technology: {
                    connectOrCreate: { where: { name }, create: { name } },
                  },
                })),
              },
            }
          : {}),
      },
      include: CHALLENGE_INCLUDE,
    });
  }

  async remove(id: number, actor: Actor): Promise<void> {
    await this.assertCanManage(id, actor);
    await this.prisma.challenge.delete({ where: { id } });
  }

  async submit(challengeId: number, dto: SubmitChallengeDto, actor: Actor) {
    const challenge = await this.prisma.challenge.findUnique({
      where: { id: challengeId },
      select: {
        id: true,
        hackathonId: true,
        hackathon: {
          select: { status: true, createdById: true },
        },
      },
    });

    if (!challenge) {
      throw new NotFoundException('Challenge introuvable');
    }

    if (challenge.hackathon.status !== HackathonStatus.active) {
      throw new BadRequestException("Ce hackathon n'est pas actif");
    }

    if (actor.role === UserRole.participant) {
      const participant = await this.prisma.hackathonParticipant.findUnique({
        where: {
          userId_hackathonId: {
            userId: actor.id,
            hackathonId: challenge.hackathonId,
          },
        },
        select: { id: true },
      });

      if (!participant) {
        throw new ForbiddenException(
          'Vous devez rejoindre ce hackathon avec une équipe avant de soumettre',
        );
      }
    }

    const pending = await this.prisma.challengeSubmission.findFirst({
      where: {
        challengeId,
        userId: actor.id,
        status: SubmissionStatus.pending,
      },
      select: { id: true },
    });

    if (pending) {
      throw new ConflictException(
        'Une soumission est déjà en attente de revue pour ce challenge',
      );
    }

    const submission = await this.prisma.challengeSubmission.create({
      data: {
        challengeId,
        userId: actor.id,
        submissionValue: dto.submissionValue,
        status: SubmissionStatus.pending,
        points: 0,
      },
    });

    await this.activityLog.log(
      'challenge_submission',
      `Soumission pour le challenge #${challengeId}`,
      { userId: actor.id },
      { challengeId, submissionId: submission.id },
    );

    if (challenge.hackathon.createdById !== actor.id) {
      await this.notifications.create(
        challenge.hackathon.createdById,
        `Nouvelle soumission en attente de revue pour le challenge #${challengeId}.`,
      );
    }

    return submission;
  }

  async myState(challengeId: number, actor: Actor) {
    const challenge = await this.prisma.challenge.findUnique({
      where: { id: challengeId },
      select: { id: true },
    });

    if (!challenge) {
      throw new NotFoundException('Challenge introuvable');
    }

    const [submissions, solve, validatedFlags, progress] = await Promise.all([
      this.prisma.challengeSubmission.findMany({
        where: { challengeId, userId: actor.id },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.challengeSolve.findUnique({
        where: {
          userId_challengeId: { userId: actor.id, challengeId },
        },
      }),
      this.prisma.validatedFlag.findMany({
        where: { userId: actor.id, flag: { challengeId } },
        include: {
          flag: { select: { id: true, name: true, points: true } },
        },
      }),
      this.prisma.userProgress.findUnique({
        where: {
          userId_challengeId: { userId: actor.id, challengeId },
        },
      }),
    ]);

    return {
      submissions,
      solved: Boolean(solve),
      solvedAt: solve?.solvedAt ?? null,
      validatedFlags,
      progress,
    };
  }

  async listSubmissions(challengeId: number, actor: Actor) {
    const challenge = await this.prisma.challenge.findUnique({
      where: { id: challengeId },
      include: { hackathon: { select: { createdById: true } } },
    });

    if (!challenge) {
      throw new NotFoundException('Challenge introuvable');
    }

    this.assertReviewer(actor, challenge.hackathon.createdById);

    return this.prisma.challengeSubmission.findMany({
      where: { challengeId },
      include: { user: { select: USER_SUMMARY } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async reviewSubmission(
    submissionId: number,
    dto: ReviewSubmissionDto,
    actor: Actor,
  ) {
    if (
      dto.status !== SubmissionStatus.active &&
      dto.status !== SubmissionStatus.rejected
    ) {
      throw new BadRequestException(
        'Le statut de revue doit être "active" ou "rejected"',
      );
    }

    const submission = await this.prisma.challengeSubmission.findUnique({
      where: { id: submissionId },
      include: {
        challenge: {
          select: {
            id: true,
            points: true,
            hackathon: { select: { createdById: true } },
          },
        },
      },
    });

    if (!submission) {
      throw new NotFoundException('Soumission introuvable');
    }

    this.assertReviewer(actor, submission.challenge.hackathon.createdById);

    const points = dto.points ?? submission.challenge.points;

    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.challengeSubmission.update({
        where: { id: submissionId },
        data: { status: dto.status, points },
        include: { user: { select: USER_SUMMARY } },
      });

      if (dto.status === SubmissionStatus.active) {
        await tx.challengeSolve.upsert({
          where: {
            userId_challengeId: {
              userId: submission.userId,
              challengeId: submission.challengeId,
            },
          },
          update: {},
          create: {
            userId: submission.userId,
            challengeId: submission.challengeId,
          },
        });
      } else {
        await tx.challengeSolve.deleteMany({
          where: {
            userId: submission.userId,
            challengeId: submission.challengeId,
          },
        });
      }

      return result;
    });

    await this.activityLog.log(
      'challenge_submission_reviewed',
      `Soumission #${submissionId} ${dto.status === SubmissionStatus.active ? 'acceptée' : 'rejetée'}`,
      { userId: actor.id },
      { submissionId, status: dto.status, points },
    );

    await this.notifications.create(
      submission.userId,
      dto.status === SubmissionStatus.active
        ? `Votre soumission a été acceptée : ${points} points.`
        : 'Votre soumission a été rejetée.',
    );

    return updated;
  }

  async createFlag(challengeId: number, dto: CreateFlagDto, actor: Actor) {
    await this.assertCanManage(challengeId, actor);

    return this.prisma.flag.create({
      data: {
        challengeId,
        name: dto.name,
        value: dto.value,
        points: dto.points,
        description: dto.description,
      },
    });
  }

  async listFlags(challengeId: number, actor: Actor) {
    await this.assertCanManage(challengeId, actor);

    return this.prisma.flag.findMany({
      where: { challengeId },
      orderBy: { id: 'asc' },
    });
  }

  async removeFlag(
    challengeId: number,
    flagId: number,
    actor: Actor,
  ): Promise<void> {
    await this.assertCanManage(challengeId, actor);

    const flag = await this.prisma.flag.findUnique({
      where: { id: flagId },
      select: { id: true, challengeId: true },
    });

    if (!flag || flag.challengeId !== challengeId) {
      throw new NotFoundException('Flag introuvable');
    }

    await this.prisma.flag.delete({ where: { id: flagId } });
  }

  async validateFlag(challengeId: number, dto: ValidateFlagDto, actor: Actor) {
    const challenge = await this.prisma.challenge.findUnique({
      where: { id: challengeId },
      select: {
        id: true,
        points: true,
        hackathon: { select: { status: true } },
      },
    });

    if (!challenge) {
      throw new NotFoundException('Challenge introuvable');
    }

    if (challenge.hackathon.status !== HackathonStatus.active) {
      throw new BadRequestException("Ce hackathon n'est pas actif");
    }

    const flag = await this.prisma.flag.findFirst({
      where: { challengeId, value: dto.value },
      select: { id: true, name: true, points: true },
    });

    if (!flag) {
      throw new BadRequestException('Flag invalide');
    }

    const alreadyValidated = await this.prisma.validatedFlag.findUnique({
      where: {
        userId_flagId: { userId: actor.id, flagId: flag.id },
      },
      select: { id: true },
    });

    if (alreadyValidated) {
      throw new ConflictException('Vous avez déjà validé ce flag');
    }

    await this.prisma.$transaction([
      this.prisma.validatedFlag.create({
        data: { userId: actor.id, flagId: flag.id },
      }),
      this.prisma.challengeSolve.upsert({
        where: {
          userId_challengeId: { userId: actor.id, challengeId },
        },
        update: {},
        create: { userId: actor.id, challengeId },
      }),
    ]);

    await this.activityLog.log(
      'flag_validated',
      `Flag "${flag.name}" validé sur le challenge #${challengeId}`,
      { userId: actor.id },
      { challengeId, flagId: flag.id, challengePoints: challenge.points },
    );

    return {
      flag: { id: flag.id, name: flag.name, points: flag.points },
      challengePoints: challenge.points,
    };
  }

  private normalizeTechnologies(values?: string[]): string[] {
    if (!values?.length) {
      return [];
    }

    return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
  }

  private assertManager(actor: Actor, hackathonCreatorId: number): void {
    if (actor.role !== UserRole.admin && hackathonCreatorId !== actor.id) {
      throw new ForbiddenException(
        'Seul le créateur du hackathon ou un administrateur peut gérer ses challenges',
      );
    }
  }

  private assertReviewer(actor: Actor, hackathonCreatorId: number): void {
    if (actor.role === UserRole.judge || actor.role === UserRole.admin) {
      return;
    }

    if (hackathonCreatorId === actor.id) {
      return;
    }

    throw new ForbiddenException(
      'Seuls les juges, le créateur du hackathon ou un administrateur peuvent évaluer les soumissions',
    );
  }

  private async assertCanManage(id: number, actor: Actor) {
    const challenge = await this.prisma.challenge.findUnique({
      where: { id },
      include: { hackathon: { select: { createdById: true } } },
    });

    if (!challenge) {
      throw new NotFoundException('Challenge introuvable');
    }

    this.assertManager(actor, challenge.hackathon.createdById);

    return challenge;
  }
}

