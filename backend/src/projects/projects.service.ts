import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, ProjectStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActivityLogService } from '../common/services/activity-log.service';
import { NotificationsService } from '../notifications/notifications.service';
import { CreateEvaluationDto } from './dto/create-evaluation.dto';
import { CreateProjectDto } from './dto/create-project.dto';
import { QueryProjectsDto } from './dto/query-projects.dto';
import { UpdateProjectDto } from './dto/update-project.dto';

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

const PROJECT_LIST_INCLUDE = {
  team: { select: { id: true, name: true, leaderId: true } },
  hackathon: { select: { id: true, name: true } },
  challenge: { select: { id: true, title: true, points: true } },
  _count: { select: { evaluations: true } },
} satisfies Prisma.ProjectInclude;

const PROJECT_DETAIL_INCLUDE = {
  ...PROJECT_LIST_INCLUDE,
  evaluations: {
    include: { judge: { select: USER_SUMMARY } },
    orderBy: { createdAt: 'desc' as const },
  },
} satisfies Prisma.ProjectInclude;

@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activityLog: ActivityLogService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(dto: CreateProjectDto, actor: Actor) {
    const [team, challenge] = await Promise.all([
      this.prisma.team.findUnique({
        where: { id: dto.teamId },
        select: { id: true, name: true, leaderId: true, hackathonId: true },
      }),
      this.prisma.challenge.findUnique({
        where: { id: dto.challengeId },
        select: { id: true, title: true, hackathonId: true },
      }),
    ]);

    if (!team) {
      throw new NotFoundException('Équipe introuvable');
    }

    if (actor.role !== UserRole.admin && team.leaderId !== actor.id) {
      throw new ForbiddenException(
        "Seul le leader de l'équipe peut soumettre un projet",
      );
    }

    if (team.hackathonId !== dto.hackathonId) {
      throw new BadRequestException(
        "Cette équipe n'est pas inscrite à ce hackathon",
      );
    }

    if (!challenge) {
      throw new NotFoundException('Challenge introuvable');
    }

    if (challenge.hackathonId !== dto.hackathonId) {
      throw new BadRequestException(
        'Ce challenge appartient à un autre hackathon',
      );
    }

    const existing = await this.prisma.project.findFirst({
      where: { teamId: dto.teamId, hackathonId: dto.hackathonId },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException(
        'Cette équipe a déjà soumis un projet pour ce hackathon',
      );
    }

    const project = await this.prisma.project.create({
      data: {
        name: dto.name,
        description: dto.description,
        teamId: dto.teamId,
        hackathonId: dto.hackathonId,
        challengeId: dto.challengeId,
        repositoryUrl: dto.repositoryUrl,
        demoUrl: dto.demoUrl,
        documentationUrl: dto.documentationUrl,
        technologies: dto.technologies,
        version: dto.version,
      },
      include: PROJECT_DETAIL_INCLUDE,
    });

    await this.activityLog.log(
      'project_created',
      `Projet "${project.name}" soumis pour le hackathon #${dto.hackathonId}`,
      { userId: actor.id },
      { projectId: project.id, teamId: dto.teamId },
    );

    return project;
  }

  async findAll(query: QueryProjectsDto) {
    const where: Prisma.ProjectWhereInput = {};

    if (query.hackathonId) {
      where.hackathonId = query.hackathonId;
    }
    if (query.teamId) {
      where.teamId = query.teamId;
    }
    if (query.status) {
      where.status = query.status;
    }
    if (query.search) {
      where.name = { contains: query.search, mode: 'insensitive' };
    }

    const skip = (query.page - 1) * query.limit;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.project.findMany({
        where,
        include: PROJECT_LIST_INCLUDE,
        orderBy: [{ score: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: query.limit,
      }),
      this.prisma.project.count({ where }),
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
    const project = await this.prisma.project.findUnique({
      where: { id },
      include: PROJECT_DETAIL_INCLUDE,
    });

    if (!project) {
      throw new NotFoundException('Projet introuvable');
    }

    return project;
  }

  async update(id: number, dto: UpdateProjectDto, actor: Actor) {
    await this.assertCanManage(id, actor);

    return this.prisma.project.update({
      where: { id },
      data: {
        name: dto.name,
        description: dto.description,
        repositoryUrl: dto.repositoryUrl,
        demoUrl: dto.demoUrl,
        documentationUrl: dto.documentationUrl,
        technologies: dto.technologies,
        version: dto.version,
      },
      include: PROJECT_DETAIL_INCLUDE,
    });
  }

  async remove(id: number, actor: Actor): Promise<void> {
    await this.assertCanManage(id, actor);
    await this.prisma.project.delete({ where: { id } });
  }

  async updateStatus(id: number, status: ProjectStatus, actorId?: number) {
    const project = await this.prisma.project.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        team: { select: { leaderId: true } },
      },
    });

    if (!project) {
      throw new NotFoundException('Projet introuvable');
    }

    const updated = await this.prisma.project.update({
      where: { id },
      data: { status },
      include: PROJECT_DETAIL_INCLUDE,
    });

    await this.activityLog.log(
      'project_status_changed',
      `Statut du projet "${project.name}" : ${status}`,
      { userId: actorId },
      { projectId: id, status },
    );

    if (actorId !== project.team.leaderId) {
      await this.notifications.create(
        project.team.leaderId,
        `Le statut de votre projet "${project.name}" est désormais : ${status}.`,
      );
    }

    return updated;
  }

  async listEvaluations(projectId: number) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true },
    });

    if (!project) {
      throw new NotFoundException('Projet introuvable');
    }

    return this.prisma.evaluation.findMany({
      where: { projectId },
      include: { judge: { select: USER_SUMMARY } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async addEvaluation(projectId: number, dto: CreateEvaluationDto, actor: Actor) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        name: true,
        status: true,
        team: { select: { leaderId: true } },
      },
    });

    if (!project) {
      throw new NotFoundException('Projet introuvable');
    }

    if (project.status === ProjectStatus.rejected) {
      throw new BadRequestException('Ce projet a été rejeté et ne peut plus être évalué');
    }

    const evaluation = await this.prisma.evaluation.upsert({
      where: {
        projectId_judgeId: { projectId, judgeId: actor.id },
      },
      update: {
        score: dto.score,
        criteria: dto.criteria,
        comments: dto.comments,
      },
      create: {
        projectId,
        judgeId: actor.id,
        score: dto.score,
        criteria: dto.criteria,
        comments: dto.comments,
      },
      include: { judge: { select: USER_SUMMARY } },
    });

    const aggregate = await this.prisma.evaluation.aggregate({
      where: { projectId },
      _avg: { score: true },
      _count: { _all: true },
    });

    const average = aggregate._avg.score ?? dto.score;
    const projectScore = Math.round(average);

    await this.prisma.project.update({
      where: { id: projectId },
      data: { score: projectScore },
    });

    await this.activityLog.log(
      'project_evaluated',
      `Projet "${project.name}" évalué : ${projectScore}/100`,
      { userId: actor.id },
      { projectId, score: projectScore },
    );

    if (project.team.leaderId !== actor.id) {
      await this.notifications.create(
        project.team.leaderId,
        `Votre projet "${project.name}" a été évalué : ${projectScore}/100.`,
      );
    }

    return {
      evaluation,
      projectScore,
      evaluationsCount: aggregate._count._all,
    };
  }

  private async assertCanManage(id: number, actor: Actor) {
    const project = await this.prisma.project.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        team: { select: { leaderId: true } },
      },
    });

    if (!project) {
      throw new NotFoundException('Projet introuvable');
    }

    if (actor.role !== UserRole.admin && project.team.leaderId !== actor.id) {
      throw new ForbiddenException(
        "Seul le leader de l'équipe ou un administrateur peut modifier ce projet",
      );
    }

    return project;
  }
}
