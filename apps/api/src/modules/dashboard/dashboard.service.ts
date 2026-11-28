import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveOrgId(orgId?: string): Promise<string> {
    if (orgId) return orgId;
    let org = await this.prisma.organization.findFirst();
    if (!org) {
      org = await this.prisma.organization.create({
        data: { name: 'MRM Default Organization', slug: 'mrm-default-org' },
      });
    }
    return org.id;
  }

  async getOverview(orgId?: string) {
    const organizationId = await this.resolveOrgId(orgId);

    const [
      totalLeads,
      leadsByStatus,
      totalCampaigns,
      emailsSent,
      emailsOpened,
      recentActivities,
      recentLeads,
    ] = await Promise.all([
      this.prisma.lead.count({ where: { organizationId, deletedAt: null } }),
      this.prisma.lead.groupBy({
        by: ['status'],
        where: { organizationId, deletedAt: null },
        _count: { _all: true },
      }),
      this.prisma.campaign.count({ where: { organizationId } }),
      this.prisma.emailLog.count({
        where: { organizationId, status: { in: ['SENT', 'OPENED'] } },
      }),
      this.prisma.emailLog.count({
        where: { organizationId, openedAt: { not: null } },
      }),
      this.prisma.leadActivity.findMany({
        where: { lead: { organizationId } },
        include: { lead: { select: { id: true, businessName: true, status: true } } },
        orderBy: { createdAt: 'desc' },
        take: 8,
      }),
      this.prisma.lead.findMany({
        where: { organizationId, deletedAt: null },
        select: { createdAt: true },
        orderBy: { createdAt: 'asc' },
        take: 200,
      }),
    ]);

    const statusMap: Record<string, number> = {};
    for (const row of leadsByStatus) {
      statusMap[row.status] = row._count._all;
    }

    const openRate = emailsSent > 0 ? Math.round((emailsOpened / emailsSent) * 100) : 0;

    // Group pipeline stages for bar chart
    const pipelineChart = [
      { stage: 'New', count: statusMap['NEW'] || 0 },
      { stage: 'Qualified', count: statusMap['QUALIFIED'] || 0 },
      { stage: 'Contacted', count: statusMap['CONTACTED'] || 0 },
      { stage: 'Replied', count: statusMap['REPLIED'] || 0 },
      { stage: 'Converted', count: statusMap['CONVERTED'] || 0 },
    ];

    return {
      kpis: {
        totalLeads,
        newLeads: statusMap['NEW'] || 0,
        qualifiedLeads: statusMap['QUALIFIED'] || 0,
        contactedLeads: statusMap['CONTACTED'] || 0,
        repliedLeads: statusMap['REPLIED'] || 0,
        convertedLeads: statusMap['CONVERTED'] || 0,
        totalCampaigns,
        emailsSent,
        emailsOpened,
        openRate,
      },
      pipelineChart,
      recentActivities,
    };
  }

  async quickSearch(query: string, orgId?: string) {
    if (!query || query.trim().length === 0) {
      return { leads: [], campaigns: [] };
    }

    const organizationId = await this.resolveOrgId(orgId);
    const q = query.trim();

    const [leads, campaigns] = await Promise.all([
      this.prisma.lead.findMany({
        where: {
          organizationId,
          deletedAt: null,
          OR: [
            { businessName: { contains: q, mode: 'insensitive' } },
            { businessEmail: { contains: q, mode: 'insensitive' } },
            { location: { contains: q, mode: 'insensitive' } },
            { businessCategory: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: {
          id: true,
          businessName: true,
          businessEmail: true,
          location: true,
          businessCategory: true,
          status: true,
        },
        take: 5,
      }),
      this.prisma.campaign.findMany({
        where: {
          organizationId,
          name: { contains: q, mode: 'insensitive' },
        },
        select: {
          id: true,
          name: true,
          status: true,
          dailyLimit: true,
        },
        take: 5,
      }),
    ]);

    return { leads, campaigns };
  }
}
