import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ImportsService {
  private readonly logger = new Logger(ImportsService.name);

  constructor(protected readonly prisma: PrismaService) {}

  async listImports(organizationId: string) {
    const logs = await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.auditLog.findMany({
        where: {
          organizationId,
          action: { in: ['CSV_IMPORT_COMMITTED', 'LEADS_IMPORTED'] },
        },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
    );

    return {
      imports: logs.map((log) => {
        const meta = (log.metadata ?? {}) as Record<string, any>;
        return {
          id: log.id,
          filename: meta.filename ?? 'leads-import.csv',
          totalRows: Number(meta.totalRows ?? meta.importedCount ?? 0),
          importedCount: Number(meta.importedCount ?? 0),
          skippedCount: Number(meta.skippedCount ?? 0),
          rejectedCount: Number(meta.rejectedCount ?? 0),
          status: 'COMPLETED',
          createdAt: log.createdAt.toISOString(),
        };
      }),
    };
  }

  async getRejectedReportCsv(organizationId: string, importId: string): Promise<string> {
    const log = await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.auditLog.findFirst({
        where: { id: importId, organizationId },
      }),
    );

    if (!log) {
      throw new NotFoundException(`Import record "${importId}" not found`);
    }

    const meta = (log.metadata ?? {}) as Record<string, any>;
    const rejectedRows = Array.isArray(meta.rejectedRows) ? meta.rejectedRows : [];
    const lines = ['row,reason,value'];
    for (const row of rejectedRows) {
      lines.push(
        `"${String(row.row ?? '').replace(/"/g, '""')}","${String(row.reason ?? '').replace(/"/g, '""')}","${String(row.value ?? '').replace(/"/g, '""')}"`,
      );
    }
    return lines.join('\n');
  }
}
