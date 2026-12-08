import { BadRequestException, Body, Controller, Get, Patch } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CurrentOrg } from '../../common/decorators/tenant.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('workspace')
export class WorkspaceController {
  constructor(private readonly prisma: PrismaService) {}

  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @Get()
  async getWorkspace(@CurrentOrg() orgId: string) {
    const org = await this.prisma.withWorkspace(orgId, (tx) =>
      tx.organization.findUnique({
        where: { id: orgId },
        select: { id: true, name: true, slug: true, isActive: true, createdAt: true },
      }),
    );
    return { workspace: org };
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @Patch()
  async updateWorkspace(
    @CurrentOrg() orgId: string,
    @Body() body: { name?: string },
  ) {
    const updated = await this.prisma.withWorkspace(orgId, async (tx) => {
      const existing = await tx.organization.findUnique({
        where: { id: orgId },
        select: { id: true, name: true },
      });
      if (!existing) throw new BadRequestException('Workspace not found');

      const nextName = body.name ? body.name.trim() : existing.name;
      if (nextName.length < 2) throw new BadRequestException('Workspace name too short');

      return tx.organization.update({
        where: { id: orgId },
        data: { name: nextName },
        select: { id: true, name: true, slug: true, isActive: true, createdAt: true },
      });
    });

    return { workspace: updated };
  }
}
