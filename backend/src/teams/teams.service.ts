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
  TeamAdhesionStatus,
  UserRole,
  UserStatus,
} from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { ActivityLogService } from '../common/services/activity-log.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { AddTeamMemberDto } from './dto/add-team-member.dto';
import { CreateTeamDto } from './dto/create-team.dto';
import { JoinTeamDto } from './dto/join-team.dto';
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
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly activityLog: ActivityLogService,
  ) {}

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
          invitationCode: this.generateInvitationCode(),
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

    await this.activityLog.log(
      'team_created',
      `Équipe "${team.name}" créée`,
      { userId: actor.id },
      { teamId: team.id, hackathonId: dto.hackathonId },
    );

    return this.findOneWithInclude(team.id);
  }

  async findAll(query: QueryTeamsDto) {
    const where: Prisma.TeamWhereInput = {};

    if (query.hackathonId) {
      where.hackathonId = query.hackathonId;
    }
    if (query.search) {
      where.name = { contains: query.search, mode: 'insensitive' };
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
        OR: [
          { email: { equals: dto.identifier, mode: 'insensitive' } },
          { username: { equals: dto.identifier, mode: 'insensitive' } },
        ],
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

    await this.activityLog.log(
      'team_member_added',
      `Membre ${user.username} ajouté à l'équipe "${team.name}"`,
      { userId: actor.id },
      { teamId, memberId: user.id },
    );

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

    await this.activityLog.log(
      'team_member_removed',
      `Membre #${userId} retiré de l'équipe #${teamId}`,
      { userId: actor.id },
      { teamId, memberId: userId },
    );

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

    await this.activityLog.log(
      'team_left',
      `Départ de l'équipe #${teamId}`,
      { userId: actor.id },
      { teamId },
    );
  }

  async getInvitationCode(teamId: number, actor: Actor) {
    await this.assertCanManage(teamId, actor);

    const team = await this.prisma.team.findUnique({
      where: { id: teamId },
      select: { id: true, name: true, invitationCode: true },
    });

    if (!team) {
      throw new NotFoundException('Équipe introuvable');
    }

    // Les équipes créées avant l'ajout des codes d'invitation n'en ont pas.
    // On en génère un à la première consultation.
    if (!team.invitationCode) {
      return this.prisma.team.update({
        where: { id: teamId },
        data: { invitationCode: this.generateInvitationCode() },
        select: { id: true, name: true, invitationCode: true },
      });
    }

    return team;
  }

  async regenerateInvitationCode(teamId: number, actor: Actor) {
    await this.assertCanManage(teamId, actor);

    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        return await this.prisma.team.update({
          where: { id: teamId },
          data: { invitationCode: this.generateInvitationCode() },
          select: { id: true, name: true, invitationCode: true },
        });
      } catch (error) {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2002'
        ) {
          continue;
        }
        throw error;
      }
    }

    throw new ConflictException(
      "Impossible de générer un code d'invitation unique, réessayez",
    );
  }

  async joinViaCode(dto: JoinTeamDto, actor: Actor) {
    const code = dto.code.trim().toUpperCase();

    const team = await this.prisma.team.findUnique({
      where: { invitationCode: code },
      include: {
        hackathon: {
          select: {
            id: true,
            name: true,
            status: true,
            maxTeamMembers: true,
          },
        },
        _count: { select: { members: true } },
      },
    });

    if (!team) {
      throw new NotFoundException("Code d'invitation invalide");
    }

    if (team.hackathon.status !== HackathonStatus.active) {
      throw new BadRequestException(
        "Ce hackathon n'est pas ouvert aux inscriptions",
      );
    }

    if (team.leaderId === actor.id) {
      throw new ConflictException('Vous êtes déjà le leader de cette équipe');
    }

    const [membership, participation] = await Promise.all([
      this.prisma.teamMember.findUnique({
        where: { userId_teamId: { userId: actor.id, teamId: team.id } },
        select: { id: true },
      }),
      this.prisma.hackathonParticipant.findUnique({
        where: {
          userId_hackathonId: {
            userId: actor.id,
            hackathonId: team.hackathonId,
          },
        },
        select: { id: true },
      }),
    ]);

    if (membership) {
      throw new ConflictException('Vous faites déjà partie de cette équipe');
    }
    if (participation) {
      throw new ConflictException(
        'Vous participez déjà à ce hackathon avec une autre équipe',
      );
    }
    if (team._count.members >= team.hackathon.maxTeamMembers) {
      throw new ConflictException("L'équipe a atteint sa taille maximale");
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.teamMember.create({
        data: { teamId: team.id, userId: actor.id },
      });
      await tx.hackathonParticipant.create({
        data: {
          userId: actor.id,
          teamId: team.id,
          hackathonId: team.hackathonId,
          participationStatus: ParticipationStatus.accepted,
        },
      });
      await tx.teamAdhesion.updateMany({
        where: {
          teamId: team.id,
          userId: actor.id,
          status: TeamAdhesionStatus.pending,
        },
        data: { status: TeamAdhesionStatus.validated },
      });
    });

    await this.notifications.create(
      team.leaderId,
      `Un nouveau membre a rejoint votre équipe "${team.name}" via le code d'invitation.`,
    );

    await this.activityLog.log(
      'team_joined',
      `Adhésion à l'équipe "${team.name}" via un code d'invitation`,
      { userId: actor.id },
      { teamId: team.id },
    );

    return this.findOneWithInclude(team.id);
  }

  async changeLeader(teamId: number, newLeaderId: number, actor: Actor) {
    const team = await this.assertCanManage(teamId, actor);

    const membership = await this.prisma.teamMember.findUnique({
      where: {
        userId_teamId: { userId: newLeaderId, teamId },
      },
      select: { id: true },
    });

    if (!membership) {
      throw new BadRequestException(
        "Le nouveau leader doit être membre de l'équipe",
      );
    }

    if (team.leaderId !== newLeaderId) {
      await this.prisma.team.update({
        where: { id: teamId },
        data: { leaderId: newLeaderId },
      });

      await this.notifications.create(
        newLeaderId,
        `Vous êtes désormais leader de l'équipe ${team.name}.`,
      );

      await this.activityLog.log(
        'team_leader_changed',
        `Leadership de l'équipe "${team.name}" transféré à #${newLeaderId}`,
        { userId: actor.id },
        { teamId, newLeaderId },
      );
    }

    return this.findOneWithInclude(teamId);
  }

  async requestJoin(teamId: number, actor: Actor) {
    const team = await this.prisma.team.findUnique({
      where: { id: teamId },
      include: {
        hackathon: {
          select: {
            id: true,
            name: true,
            status: true,
            maxTeamMembers: true,
          },
        },
        _count: { select: { members: true } },
      },
    });

    if (!team) {
      throw new NotFoundException('Équipe introuvable');
    }

    if (team.hackathon.status !== HackathonStatus.active) {
      throw new BadRequestException(
        "Ce hackathon n'est pas ouvert aux inscriptions",
      );
    }

    const [membership, participation, existing] = await Promise.all([
      this.prisma.teamMember.findUnique({
        where: { userId_teamId: { userId: actor.id, teamId } },
        select: { id: true },
      }),
      this.prisma.hackathonParticipant.findUnique({
        where: {
          userId_hackathonId: {
            userId: actor.id,
            hackathonId: team.hackathonId,
          },
        },
        select: { id: true },
      }),
      this.prisma.teamAdhesion.findUnique({
        where: { teamId_userId: { teamId, userId: actor.id } },
        select: { status: true },
      }),
    ]);

    if (membership) {
      throw new ConflictException('Vous faites déjà partie de cette équipe');
    }
    if (participation) {
      throw new ConflictException(
        'Vous participez déjà à ce hackathon avec une autre équipe',
      );
    }
    if (existing?.status === TeamAdhesionStatus.pending) {
      throw new ConflictException(
        'Une demande est déjà en attente pour cette équipe',
      );
    }
    if (team._count.members >= team.hackathon.maxTeamMembers) {
      throw new ConflictException("L'équipe a atteint sa taille maximale");
    }

    const adhesion = await this.prisma.teamAdhesion.upsert({
      where: { teamId_userId: { teamId, userId: actor.id } },
      update: {
        status: TeamAdhesionStatus.pending,
        leaderId: team.leaderId,
        joinedAt: new Date(),
      },
      create: {
        teamId,
        userId: actor.id,
        leaderId: team.leaderId,
        status: TeamAdhesionStatus.pending,
        type: 'request',
      },
    });

    await this.notifications.create(
      team.leaderId,
      `Une demande d'adhésion à l'équipe "${team.name}" est en attente.`,
    );

    return adhesion;
  }

  async requests(teamId: number, actor: Actor) {
    await this.assertCanManage(teamId, actor);

    return this.prisma.teamAdhesion.findMany({
      where: { teamId, status: TeamAdhesionStatus.pending },
      include: {
        user: { select: USER_SUMMARY },
      },
      orderBy: { joinedAt: 'asc' },
    });
  }

  async acceptRequest(teamId: number, userId: number, actor: Actor) {
    const team = await this.assertCanManage(teamId, actor);

    const adhesion = await this.prisma.teamAdhesion.findUnique({
      where: { teamId_userId: { teamId, userId } },
    });

    if (!adhesion || adhesion.status !== TeamAdhesionStatus.pending) {
      throw new NotFoundException("Demande d'adhésion introuvable");
    }

    const [membership, participation] = await Promise.all([
      this.prisma.teamMember.findUnique({
        where: { userId_teamId: { userId, teamId } },
        select: { id: true },
      }),
      this.prisma.hackathonParticipant.findUnique({
        where: {
          userId_hackathonId: {
            userId,
            hackathonId: team.hackathonId,
          },
        },
        select: { id: true },
      }),
    ]);

    if (membership) {
      throw new ConflictException('Cet utilisateur est déjà membre');
    }
    if (participation) {
      throw new ConflictException(
        'Cet utilisateur participe déjà à ce hackathon',
      );
    }
    if (team._count.members >= team.hackathon.maxTeamMembers) {
      throw new ConflictException("L'équipe a atteint sa taille maximale");
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.teamAdhesion.update({
        where: { teamId_userId: { teamId, userId } },
        data: { status: TeamAdhesionStatus.validated },
      });
      await tx.teamMember.create({ data: { teamId, userId } });
      await tx.hackathonParticipant.create({
        data: {
          userId,
          teamId,
          hackathonId: team.hackathonId,
          participationStatus: ParticipationStatus.accepted,
        },
      });
    });

    await this.notifications.create(
      userId,
      `Votre demande d'adhésion à l'équipe "${team.name}" a été acceptée.`,
    );

    await this.activityLog.log(
      'team_request_accepted',
      `Demande d'adhésion de #${userId} acceptée dans l'équipe "${team.name}"`,
      { userId: actor.id },
      { teamId, memberId: userId },
    );

    return this.findOneWithInclude(teamId);
  }

  async rejectRequest(teamId: number, userId: number, actor: Actor) {
    await this.assertCanManage(teamId, actor);

    const adhesion = await this.prisma.teamAdhesion.findUnique({
      where: { teamId_userId: { teamId, userId } },
    });

    if (!adhesion || adhesion.status !== TeamAdhesionStatus.pending) {
      throw new NotFoundException("Demande d'adhésion introuvable");
    }

    await this.prisma.teamAdhesion.update({
      where: { teamId_userId: { teamId, userId } },
      data: { status: TeamAdhesionStatus.rejected },
    });

    const team = await this.prisma.team.findUnique({
      where: { id: teamId },
      select: { name: true },
    });

    await this.notifications.create(
      userId,
      `Votre demande d'adhésion à l'équipe "${team?.name ?? teamId}" a été refusée.`,
    );
  }

  private generateInvitationCode(): string {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes = randomBytes(12);
    const groups: string[] = [];
    let index = 0;

    for (let group = 0; group < 3; group += 1) {
      let chunk = '';
      for (let i = 0; i < 4; i += 1) {
        chunk += alphabet[bytes[index] % alphabet.length];
        index += 1;
      }
      groups.push(chunk);
    }

    return groups.join('-');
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
