import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';
import { CreateSavedViewDto, UpdateSavedViewDto } from './dto/saved-view.dto';

@Injectable()
export class SavedViewsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(organizationId: string, entityType: string = 'LEAD') {
    return this.prisma.savedView.findMany({
      where: {
        organizationId,
        entityType,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, organizationId: string) {
    const view = await this.prisma.savedView.findFirst({
      where: { id, organizationId },
    });
    if (!view) {
      throw new NotFoundException(`Saved view with ID ${id} not found`);
    }
    return view;
  }

  async create(organizationId: string, dto: CreateSavedViewDto) {
    if (dto.isDefault) {
      // Unset previous defaults for this entityType
      await this.prisma.savedView.updateMany({
        where: {
          organizationId,
          entityType: dto.entityType || 'LEAD',
          isDefault: true,
        },
        data: { isDefault: false },
      });
    }

    return this.prisma.savedView.create({
      data: {
        organizationId,
        name: dto.name,
        entityType: dto.entityType || 'LEAD',
        filters: dto.filters,
        visibleColumns: dto.visibleColumns || undefined,
        isDefault: dto.isDefault ?? false,
      },
    });
  }

  async update(id: string, organizationId: string, dto: UpdateSavedViewDto) {
    await this.findOne(id, organizationId);

    if (dto.isDefault) {
      const existing = await this.prisma.savedView.findUnique({ where: { id } });
      if (existing) {
        await this.prisma.savedView.updateMany({
          where: {
            organizationId,
            entityType: existing.entityType,
            isDefault: true,
          },
          data: { isDefault: false },
        });
      }
    }

    return this.prisma.savedView.update({
      where: { id },
      data: {
        ...(dto.name ? { name: dto.name } : {}),
        ...(dto.filters ? { filters: dto.filters } : {}),
        ...(dto.visibleColumns ? { visibleColumns: dto.visibleColumns } : {}),
        ...(dto.isDefault !== undefined ? { isDefault: dto.isDefault } : {}),
      },
    });
  }

  async delete(id: string, organizationId: string) {
    await this.findOne(id, organizationId);
    return this.prisma.savedView.delete({
      where: { id },
    });
  }
}
