import { Body, Controller, Get, Post, Put } from '@nestjs/common';
import { DraftStatus, Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CurrentAuth, CurrentOrg } from '../../common/decorators/tenant.decorator';
import type { AuthContext } from '../../common/decorators/tenant.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller()
export class DraftsCompatController {
  constructor(private readonly prisma: PrismaService) {}

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post('drafts/bulk-approve')
  async bulkApprove(
    @CurrentAuth() auth: AuthContext,
    @Body('draftIds') draftIds?: string[],
  ) {
    const orgId = auth.organizationId;
    const where: Prisma.DraftWhereInput = {
      organizationId: orgId,
      status: DraftStatus.DRAFT,
    };
    if (Array.isArray(draftIds) && draftIds.length > 0) {
      where.id = { in: draftIds };
    }

    const result = await this.prisma.withWorkspace(orgId, (tx) =>
      tx.draft.updateMany({
        where,
        data: {
          status: DraftStatus.APPROVED,
          approvedById: auth.userId,
          approvedAt: new Date(),
        },
      }),
    );

    return { approvedCount: result.count };
  }

  @Get('draft-settings')
  async getDraftSettings(@CurrentOrg() orgId: string) {
    const latest = await this.prisma.withWorkspace(orgId, (tx) =>
      tx.auditLog.findFirst({
        where: { organizationId: orgId, action: 'DRAFT_SETTINGS_UPDATED' },
        orderBy: { createdAt: 'desc' },
      }),
    );
    const settings = (latest?.metadata ?? {}) as Record<string, any>;
    return {
      tone: settings.draftTone ?? 'consultative',
      language: settings.draftLanguage ?? 'en',
      length: settings.draftLength ?? 'medium',
      signature: settings.draftSignature ?? 'Best regards,\nMRM Outreach Team',
    };
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Put('draft-settings')
  async updateDraftSettings(
    @CurrentAuth() auth: AuthContext,
    @Body() body: { tone?: string; language?: string; length?: string; signature?: string },
  ) {
    const orgId = auth.organizationId;
    const prevLog = await this.prisma.withWorkspace(orgId, (tx) =>
      tx.auditLog.findFirst({
        where: { organizationId: orgId, action: 'DRAFT_SETTINGS_UPDATED' },
        orderBy: { createdAt: 'desc' },
      }),
    );
    const prev = (prevLog?.metadata ?? {}) as Record<string, any>;
    const next = {
      draftTone: body.tone ?? prev.draftTone ?? 'consultative',
      draftLanguage: body.language ?? prev.draftLanguage ?? 'en',
      draftLength: body.length ?? prev.draftLength ?? 'medium',
      draftSignature: body.signature ?? prev.draftSignature ?? 'Best regards,\nMRM Outreach Team',
    };
    await this.prisma.withWorkspace(orgId, (tx) =>
      tx.auditLog.create({
        data: {
          organizationId: orgId,
          userId: auth.userId,
          action: 'DRAFT_SETTINGS_UPDATED',
          entityType: 'Organization',
          entityId: orgId,
          metadata: next as Prisma.InputJsonValue,
        },
      }),
    );
    return {
      tone: next.draftTone,
      language: next.draftLanguage,
      length: next.draftLength,
      signature: next.draftSignature,
    };
  }
}
