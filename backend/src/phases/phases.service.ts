import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PhaseType, Prisma, UserRole } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePhaseDto } from './dto/create-phase.dto';
import { UpdatePhaseDto } from './dto/update-phase.dto';

export interface Actor {
  id: number;
  role: UserRole;
}

const PHASE_INCLUDE = {
  _count: { select: { qualifications: true, scores: true } },
} satisfies Prisma.PhaseInclude;

@Injectable()
export class PhasesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(hackathonId: number, dto: CreatePhaseDto, actor: Actor) {
    await this.assertCanManageHackathon(hackathonId, actor);
    this.assertDates(dto.start, dto.end);

    return this.prisma.phase.create({
      data: {
        hackathonId,
        name: dto.name,
        phaseType: dto.phaseType ?? PhaseType.open,
        start: dto.start,
        end: dto.end,
        position: dto.position ?? 0,
        frozenLeaderboard: dto.frozenLeaderboard ?? false,
      },
      include: PHASE_INCLUDE,
    });
  }

  async findAll(hackathonId: number) {
    const hackathon = await this.prisma.hackathon.findUnique({
      where: { id: hackathonId },
      select: { id: true },
    });

    if (!hackathon) {
      throw new NotFoundException('Hackathon introuvable');
    }

    return this.prisma.phase.findMany({
      where: { hackathonId },
      include: PHASE_INCLUDE,
      orderBy: [{ position: 'asc' }, { start: 'asc' }],
    });
  }

  async findOne(id: number) {
    const phase = await this.prisma.phase.findUnique({
      where: { id },
      include: {
        ...PHASE_INCLUDE,
        hackathon: { select: { id: true, name: true, createdById: true } },
      },
    });

    if (!phase) {
      throw new NotFoundException('Phase introuvable');
    }

    return phase;
  }

  async update(id: number, dto: UpdatePhaseDto, actor: Actor) {
    const phase = await this.assertCanManage(id, actor);

    const start = dto.start ?? phase.start;
    const end = dto.end ?? phase.end;
    this.assertDates(start, end);

    return this.prisma.phase.update({
      where: { id },
      data: {
        name: dto.name,
        phaseType: dto.phaseType,
        start: dto.start,
        end: dto.end,
        position: dto.position,
        frozenLeaderboard: dto.frozenLeaderboard,
      },
      include: PHASE_INCLUDE,
    });
  }

  async remove(id: number, actor: Actor): Promise<void> {
    await this.assertCanManage(id, actor);
    await this.prisma.phase.delete({ where: { id } });
  }

  async findActive(hackathonId: number, actor: Actor) {
    const now = new Date();

    const phase = await this.prisma.phase.findFirst({
      where: {
        hackathonId,
        start: { lte: now },
        end: { gte: now },
      },
      include: PHASE_INCLUDE,
      orderBy: { start: 'asc' },
    });

    if (!phase) {
      return { phase: null, qualified: false };
    }

    const qualified = await this.isQualified(phase, actor);

    return { phase, qualified };
  }

  async qualify(
    hackathonId: number,
    phaseId: number,
    targetUserId: number,
    actor: Actor,
  ) {
    await this.assertCanManageHackathon(hackathonId, actor);

    const [phase, user] = await Promise.all([
      this.prisma.phase.findUnique({
        where: { id: phaseId },
        select: { id: true, hackathonId: true, name: true, phaseType: true },
      }),
      this.prisma.user.findUnique({
        where: { id: targetUserId },
        select: { id: true, status: true },
      }),
    ]);

    if (!phase || phase.hackathonId !== hackathonId) {
      throw new NotFoundException('Phase introuvable pour ce hackathon');
    }

    if (!user || user.status !== 'active') {
      throw new NotFoundException('Utilisateur introuvable ou désactivé');
    }

    const qualification = await this.prisma.hackathonQualification.upsert({
      where: {
        userId_phaseId: { userId: targetUserId, phaseId },
      },
      update: {},
      create: {
        userId: targetUserId,
        phaseId,
        hackathonId,
      },
    });

    await this.notifications.create(
      targetUserId,
      `Vous êtes qualifié pour la phase "${phase.name}".`,
    );

    return qualification;
  }

  async qualifications(phaseId: number, actor: Actor) {
    const phase = await this.prisma.phase.findUnique({
      where: { id: phaseId },
      include: { hackathon: { select: { createdById: true } } },
    });

    if (!phase) {
      throw new NotFoundException('Phase introuvable');
    }

    if (
      actor.role !== UserRole.admin &&
      phase.hackathon.createdById !== actor.id
    ) {
      throw new ForbiddenException(
        'Seul le créateur du hackathon ou un administrateur peut consulter les qualifications',
      );
    }

    return this.prisma.hackathonQualification.findMany({
      where: { phaseId },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            fullname: true,
            email: true,
            school: true,
          },
        },
      },
      orderBy: { qualifiedAt: 'asc' },
    });
  }

  private async isQualified(
    phase: { id: number; phaseType: PhaseType },
    actor: Actor,
  ): Promise<boolean> {
    if (actor.role === UserRole.admin || phase.phaseType === PhaseType.open) {
      return true;
    }

    const qualification = await this.prisma.hackathonQualification.findUnique({
      where: {
        userId_phaseId: { userId: actor.id, phaseId: phase.id },
      },
      select: { id: true },
    });

    return Boolean(qualification);
  }

  private assertDates(start: Date, end: Date): void {
    if (end.getTime() <= start.getTime()) {
      throw new BadRequestException(
        'La date de fin de phase doit être postérieure à la date de début',
      );
    }
  }

  private async assertCanManageHackathon(hackathonId: number, actor: Actor) {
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
        'Seul le créateur du hackathon ou un administrateur peut gérer ses phases',
      );
    }

    return hackathon;
  }

  private async assertCanManage(id: number, actor: Actor) {
    const phase = await this.prisma.phase.findUnique({
      where: { id },
      include: { hackathon: { select: { createdById: true } } },
    });

    if (!phase) {
      throw new NotFoundException('Phase introuvable');
    }

    if (
      actor.role !== UserRole.admin &&
      phase.hackathon.createdById !== actor.id
    ) {
      throw new ForbiddenException(
        'Seul le créateur du hackathon ou un administrateur peut gérer ses phases',
      );
    }

    return phase;
  }
}
