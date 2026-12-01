import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  HackathonStatus,
  ParticipationStatus,
  Prisma,
  UserRole,
  UserStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AddTeamMemberDto } from './dto/add-team-member.dto';
import { CreateTeamDto } from './dto/create-team.dto';
import { QueryTeamsDto } from './dto/query-teams.dto';
import { UpdateTeamDto } from './dto/update-team.dto';

export interface Actor {
  id: number;
  role: UserRole;
}

const USER_SUMMARY = {
  id: true,
  username: true,
  fullname: true,
  profilePicture: true,
  school: true,
} as const;

const TEAM_INCLUDE = {
  leader: { select: USER_SUMMARY },
  hackathon: {
    select: {
      id: true,
      name: true,
      startDate: true,
      endDate: true,
      maxTeamMembers: true,
      status: true,
    },
  },
  members: {
    include: { user: { select: USER_SUMMARY } },
    orderBy: { joinedAt: 'asc' as const },
  },
  _count: { select: { members: true, projects: true } },
} satisfies Prisma.TeamInclude;

@Injectable()
export class TeamsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateTeamDto, actor: Actor) {
    const hackathon = await this.prisma.hackathon.findUnique({
      where: { id: dto.hackathonId },
      select: {
        id: true,
        name: true,
        status: true,
        maxTeams: true,
        maxTeamMembers: true,
      },
    });

    if (!hackathon) {
      throw new NotFoundException('Hackathon introuvable');
    }

    if (hackathon.status !== HackathonStatus.active) {
      throw new BadRequestException(
        "Ce hackathon n'est pas ouvert aux inscriptions",
      );
    }

    const alreadyParticipating = await this.prisma.hackathonParticipant.findUnique(
      {
        where: {
          userId_hackathonId: {
            userId: actor.id,
            hackathonId: dto.hackathonId,
          },
        },
      },
    );

    if (alreadyParticipating) {
      throw new ConflictException(
        'Vous participez déjà à ce hackathon avec une équipe',
      );
    }

    const [teamCount, duplicateName] = await Promise.all([
      this.prisma.team.count({ where: { hackathonId: dto.hackathonId } }),
      this.prisma.team.findFirst({
        where: { hackathonId: dto.hackathonId, name: dto.name },
        select: { id: true },
      }),
    ]);

    if (teamCount >= hackathon.maxTeams) {
      throw new ConflictException(
        "Le nombre maximal d'équipes est atteint pour ce hackathon",
      );
    }

    if (duplicateName) {
      throw new ConflictException(
        'Une équipe porte déjà ce nom dans ce hackathon',
      );
    }

    const team = await this.prisma.$transaction(async (tx) => {
      const created = await tx.team.create({
        data: {
          name: dto.name,
          hackathonId: dto.hackathonId,
          leaderId: actor.id,
        },
      });

      await tx.teamMember.create({
        data: { teamId: created.id, userId: actor.id },
      });

      await tx.hackathonParticipant.create({
        data: {
          userId: actor.id,
          teamId: created.id,
          hackathonId: dto.hackathonId,
          participationStatus: ParticipationStatus.accepted,
        },
      });

      return created;
    });

    return this.findOneWithInclude(team.id);
  }

  async findAll(query: QueryTeamsDto) {
    const where: Prisma.TeamWhereInput = {};

    if (query.hackathonId) {
      where.hackathonId = query.hackathonId;
    }
    if (query.search) {
      where.name = { contains: query.search };
    }

    const skip = (query.page - 1) * query.limit;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.team.findMany({
        where,
        include: TEAM_INCLUDE,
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

  async findOne(id: number) {
    const team = await this.prisma.team.findUnique({
      where: { id },
      include: TEAM_INCLUDE,
    });

    if (!team) {
      throw new NotFoundException('Équipe introuvable');
    }

    return team;
  }

  async update(id: number, dto: UpdateTeamDto, actor: Actor) {
    const team = await this.assertCanManage(id, actor);

    if (dto.name) {
      const duplicate = await this.prisma.team.findFirst({
        where: {
          hackathonId: team.hackathonId,
          name: dto.name,
          id: { not: id },
        },
        select: { id: true },
      });

      if (duplicate) {
        throw new ConflictException(
          'Une équipe porte déjà ce nom dans ce hackathon',
        );
      }
    }

    await this.prisma.team.update({
      where: { id },
      data: { name: dto.name },
    });

    return this.findOneWithInclude(id);
  }

  async remove(id: number, actor: Actor): Promise<void> {
    await this.assertCanManage(id, actor);
    await this.prisma.team.delete({ where: { id } });
  }

  async addMember(teamId: number, dto: AddTeamMemberDto, actor: Actor) {
    const team = await this.assertCanManage(teamId, actor);

    const user = await this.prisma.user.findFirst({
      where: {
        OR: [{ email: dto.identifier }, { username: dto.identifier }],
      },
      select: { id: true, username: true, fullname: true, status: true },
    });

    if (!user || user.status !== UserStatus.active) {
      throw new NotFoundException('Utilisateur introuvable ou désactivé');
    }

    if (team._count.members >= team.hackathon.maxTeamMembers) {
      throw new ConflictException(
        "L'équipe a atteint sa taille maximale",
      );
    }

    const alreadyParticipating = await this.prisma.hackathonParticipant.findUnique(
      {
        where: {
          userId_hackathonId: {
            userId: user.id,
            hackathonId: team.hackathonId,
          },
        },
      },
    );

    if (alreadyParticipating) {
      throw new ConflictException(
        'Cet utilisateur participe déjà à ce hackathon',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.teamMember.create({
        data: { teamId, userId: user.id },
      });

      await tx.hackathonParticipant.create({
        data: {
          userId: user.id,
          teamId,
          hackathonId: team.hackathonId,
          participationStatus: ParticipationStatus.accepted,
        },
      });
    });

    return this.findOneWithInclude(teamId);
  }

  async removeMember(teamId: number, userId: number, actor: Actor) {
    const team = await this.assertCanManage(teamId, actor);

    if (team.leaderId === userId) {
      throw new BadRequestException(
        "Le leader ne peut pas être retiré. Transférez le rôle ou supprimez l'équipe.",
      );
    }

    const membership = await this.prisma.teamMember.findUnique({
      where: { userId_teamId: { userId, teamId } },
      select: { id: true },
    });

    if (!membership) {
      throw new NotFoundException("Ce membre ne fait pas partie de l'équipe");
    }

    await this.prisma.$transaction([
      this.prisma.teamMember.delete({
        where: { userId_teamId: { userId, teamId } },
      }),
      this.prisma.hackathonParticipant.deleteMany({
        where: { userId, hackathonId: team.hackathonId },
      }),
    ]);

    return this.findOneWithInclude(teamId);
  }

  async leave(teamId: number, actor: Actor): Promise<void> {
    const team = await this.prisma.team.findUnique({
      where: { id: teamId },
      select: { id: true, leaderId: true, hackathonId: true },
    });

    if (!team) {
      throw new NotFoundException('Équipe introuvable');
    }

    if (team.leaderId === actor.id) {
      throw new BadRequestException(
        "Le leader ne peut pas quitter son équipe. Supprimez-la ou transférez le rôle.",
      );
    }

    const membership = await this.prisma.teamMember.findUnique({
      where: { userId_teamId: { userId: actor.id, teamId } },
      select: { id: true },
    });

    if (!membership) {
      throw new BadRequestException("Vous ne faites pas partie de cette équipe");
    }

    await this.prisma.$transaction([
      this.prisma.teamMember.delete({
        where: { userId_teamId: { userId: actor.id, teamId } },
      }),
      this.prisma.hackathonParticipant.deleteMany({
        where: { userId: actor.id, hackathonId: team.hackathonId },
      }),
    ]);
  }

  private async findOneWithInclude(id: number) {
    const team = await this.prisma.team.findUnique({
      where: { id },
      include: TEAM_INCLUDE,
    });

    if (!team) {
      throw new NotFoundException('Équipe introuvable');
    }

    return team;
  }

  private async assertCanManage(id: number, actor: Actor) {
    const team = await this.prisma.team.findUnique({
      where: { id },
      include: {
        hackathon: {
          select: {
            id: true,
            maxTeamMembers: true,
            status: true,
          },
        },
        _count: { select: { members: true } },
      },
    });

    if (!team) {
      throw new NotFoundException('Équipe introuvable');
    }

    if (actor.role !== UserRole.admin && team.leaderId !== actor.id) {
      throw new ForbiddenException(
        "Seul le leader de l'équipe ou un administrateur peut effectuer cette action",
      );
    }

    return team;
  }
}
