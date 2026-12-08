import { Controller, Get, NotFoundException, Param, Post } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import * as dns from 'node:dns/promises';
import { PrismaService } from '../../prisma/prisma.service';
import { CurrentOrg } from '../../common/decorators/tenant.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('sending-accounts')
export class SendingAccountsController {
  constructor(private readonly prisma: PrismaService) {}

  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @Get()
  async listAccounts(@CurrentOrg() orgId: string) {
    const accounts = await this.prisma.withWorkspace(orgId, (tx) =>
      tx.sendingAccount.findMany({
        where: { organizationId: orgId },
        select: {
          id: true,
          displayName: true,
          fromName: true,
          fromEmail: true,
          replyToEmail: true,
          provider: true,
          dailyLimit: true,
          isActive: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
    );

    return { accounts };
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @Post(':id/recheck-dns')
  async recheckDns(@CurrentOrg() orgId: string, @Param('id') id: string) {
    const account = await this.prisma.withWorkspace(orgId, (tx) =>
      tx.sendingAccount.findFirst({
        where: { id, organizationId: orgId },
        select: { id: true, fromEmail: true },
      }),
    );
    if (!account) {
      throw new NotFoundException(`Sending account "${id}" not found`);
    }

    const domain = account.fromEmail.split('@')[1] ?? '';
    let hasMx = false;
    let hasSpf = false;
    let hasDmarc = false;

    if (domain) {
      const mx = await dns.resolveMx(domain).catch(() => []);
      hasMx = mx.length > 0;
      const txt = await dns.resolveTxt(domain).catch(() => []);
      hasSpf = txt.some((parts) => parts.join('').toLowerCase().includes('v=spf1'));
      const dmarcTxt = await dns.resolveTxt(`_dmarc.${domain}`).catch(() => []);
      hasDmarc = dmarcTxt.some((parts) => parts.join('').toLowerCase().includes('v=dmarc1'));
    }

    return {
      id: account.id,
      domain,
      hasMx,
      hasSpf,
      hasDmarc,
      checkedAt: new Date().toISOString(),
    };
  }
}
