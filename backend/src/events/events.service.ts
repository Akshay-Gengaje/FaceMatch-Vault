import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEventDto } from './dto/create-event.dto';

@Injectable()
export class EventsService {
  constructor(private prisma: PrismaService) {}

  async create(photographerId: string, dto: CreateEventDto) {
    return this.prisma.event.create({
      data: {
        name: dto.name,
        description: dto.description,
        photographerId,
      },
      include: {
        photographer: {
          select: { id: true, name: true, email: true },
        },
        _count: { select: { images: true, jobs: true } },
      },
    });
  }

  async findAll(userId?: string, role?: string) {
    const where = role === 'photographer' ? { photographerId: userId } : {};
    return this.prisma.event.findMany({
      where,
      include: {
        photographer: { select: { id: true, name: true, email: true } },
        _count: { select: { images: true, jobs: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(id: string) {
    const event = await this.prisma.event.findUnique({
      where: { id },
      include: {
        photographer: { select: { id: true, name: true, email: true } },
        jobs: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        _count: { select: { images: true } },
      },
    });
    if (!event) throw new NotFoundException('Event not found');
    return event;
  }

  async findByShareToken(shareToken: string) {
    const event = await this.prisma.event.findUnique({
      where: { shareToken },
      select: {
        id: true,
        name: true,
        description: true,
        coverImage: true,
        status: true,
        shareToken: true,
        totalImages: true,
        processedImages: true,
        createdAt: true,
        photographer: { select: { name: true } },
      },
    });
    if (!event) throw new NotFoundException('Event not found');
    return event;
  }

  async getEventImages(shareToken: string, page = 1, limit = 20) {
    const event = await this.prisma.event.findUnique({ where: { shareToken } });
    if (!event) throw new NotFoundException('Event not found');

    const [images, total] = await Promise.all([
      this.prisma.image.findMany({
        where: { eventId: event.id, isProcessed: true },
        select: {
          id: true,
          r2Url: true,
          thumbnailUrl: true,
          fileName: true,
          faceCount: true,
          createdAt: true,
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.image.count({
        where: { eventId: event.id, isProcessed: true },
      }),
    ]);

    return {
      images,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  async updateStatus(id: string, status: any) {
    return this.prisma.event.update({ where: { id }, data: { status } });
  }

  async verifyOwnership(eventId: string, userId: string, role: string) {
    if (role === 'company') return true;
    const event = await this.prisma.event.findUnique({ where: { id: eventId } });
    if (!event) throw new NotFoundException('Event not found');
    if (event.photographerId !== userId) throw new ForbiddenException('Access denied');
    return true;
  }
}
