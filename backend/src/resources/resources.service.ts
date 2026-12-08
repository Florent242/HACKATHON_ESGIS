import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateResourceDto } from './dto/create-resource.dto';
import { QueryResourcesDto } from './dto/query-resources.dto';
import { UpdateResourceDto } from './dto/update-resource.dto';

export interface Actor {
  id: number;
  role: UserRole;
}

const RESOURCE_INCLUDE = {
  createdBy: {
    select: { id: true, username: true, fullname: true },
  },
} satisfies Prisma.ResourceInclude;

@Injectable()
export class ResourcesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(hackathonId: number, dto: CreateResourceDto, actor: Actor) {
    await this.assertCanManage(hackathonId, actor);

    return this.prisma.resource.create({
      data: {
        hackathonId,
        title: dto.title,
        description: dto.description,
        type: dto.type,
        url: dto.url,
        createdById: actor.id,
      },
      include: RESOURCE_INCLUDE,
    });
  }

  async findAll(hackathonId: number, query: QueryResourcesDto) {
    const hackathon = await this.prisma.hackathon.findUnique({
      where: { id: hackathonId },
      select: { id: true },
    });

    if (!hackathon) {
      throw new NotFoundException('Hackathon introuvable');
    }

    const where: Prisma.ResourceWhereInput = { hackathonId };

    if (query.type) {
      where.type = query.type;
    }
    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const skip = (query.page - 1) * query.limit;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.resource.findMany({
        where,
        include: RESOURCE_INCLUDE,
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

  async findOne(id: number) {
    const resource = await this.prisma.resource.findUnique({
      where: { id },
      include: {
        ...RESOURCE_INCLUDE,
        hackathon: { select: { id: true, name: true } },
      },
    });

    if (!resource) {
      throw new NotFoundException('Ressource introuvable');
    }

    return resource;
  }

  async update(id: number, dto: UpdateResourceDto, actor: Actor) {
    const resource = await this.prisma.resource.findUnique({
      where: { id },
      include: { hackathon: { select: { createdById: true } } },
    });

    if (!resource) {
      throw new NotFoundException('Ressource introuvable');
    }

    this.assertManager(actor, resource.hackathon.createdById);

    return this.prisma.resource.update({
      where: { id },
      data: {
        title: dto.title,
        description: dto.description,
        type: dto.type,
        url: dto.url,
      },
      include: RESOURCE_INCLUDE,
    });
  }

  async remove(id: number, actor: Actor): Promise<void> {
    const resource = await this.prisma.resource.findUnique({
      where: { id },
      include: { hackathon: { select: { createdById: true } } },
    });

    if (!resource) {
      throw new NotFoundException('Ressource introuvable');
    }

    this.assertManager(actor, resource.hackathon.createdById);

    await this.prisma.resource.delete({ where: { id } });
  }

  private assertManager(actor: Actor, hackathonCreatorId: number): void {
    if (actor.role !== UserRole.admin && hackathonCreatorId !== actor.id) {
      throw new ForbiddenException(
        'Seul le créateur du hackathon ou un administrateur peut gérer ses ressources',
      );
    }
  }

  private async assertCanManage(hackathonId: number, actor: Actor) {
    const hackathon = await this.prisma.hackathon.findUnique({
      where: { id: hackathonId },
      select: { id: true, createdById: true },
    });

    if (!hackathon) {
      throw new NotFoundException('Hackathon introuvable');
    }

    this.assertManager(actor, hackathon.createdById);

    return hackathon;
  }
}
