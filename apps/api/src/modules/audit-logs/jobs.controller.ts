import { Controller, Get } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CurrentOrg } from '../../common/decorators/tenant.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('jobs')
export class JobsController {
  constructor(private readonly prisma: PrismaService) {}

  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @Get()
  async listJobs(@CurrentOrg() orgId: string) {
    const [scrapeJobs, exportJobs, agentRuns] = await this.prisma.withWorkspace(orgId, (tx) =>
      Promise.all([
        tx.scrapeJob.findMany({
          where: { organizationId: orgId },
          orderBy: { createdAt: 'desc' },
          take: 20,
        }),
        tx.exportJob.findMany({
          where: { organizationId: orgId },
          orderBy: { createdAt: 'desc' },
          take: 20,
        }),
        tx.agentRun.findMany({
          where: { organizationId: orgId },
          orderBy: { createdAt: 'desc' },
          take: 20,
        }),
      ]),
    );

    const jobs = [
      ...scrapeJobs.map((j) => ({
        id: j.id,
        type: 'SEARCH_SCRAPE',
        status: j.status,
        label: j.targetUrl,
        createdAt: j.createdAt.toISOString(),
      })),
      ...exportJobs.map((j) => ({
        id: j.id,
        type: 'XLSX_EXPORT',
        status: j.status,
        label: `Export (${j.rowCount} rows)`,
        createdAt: j.createdAt.toISOString(),
      })),
      ...agentRuns.map((j) => ({
        id: j.id,
        type: 'AGENT_RUN',
        status: j.status,
        label: j.prompt.slice(0, 80),
        createdAt: j.createdAt.toISOString(),
      })),
    ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return { jobs };
  }
}
