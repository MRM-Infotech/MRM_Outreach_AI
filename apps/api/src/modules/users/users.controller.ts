import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import * as crypto from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { CurrentAuth, CurrentOrg } from '../../common/decorators/tenant.decorator';
import type { AuthContext } from '../../common/decorators/tenant.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { hashPassword, verifyPassword } from '../../common/utils/password.util';
import { mapUserRoleToWorkspaceRole } from '../../common/utils/permissions.util';

@Controller('users')
export class UsersController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  @Patch('me')
  async updateOwnProfile(@CurrentAuth() auth: AuthContext, @Body('name') name: string) {
    const cleanName = (name ?? '').trim();
    if (cleanName.length < 2) throw new BadRequestException('Name must be at least 2 characters');
    return this.prisma.withUser(auth.userId, (tx) =>
      tx.user.update({
        where: { id: auth.userId },
        data: { name: cleanName },
        select: { id: true, name: true, email: true },
      }),
    );
  }

  @Post('me/change-password')
  async changePassword(
    @CurrentAuth() auth: AuthContext,
    @Body() body: { currentPassword?: string; newPassword?: string },
  ) {
    if (!body.currentPassword || !body.newPassword || body.newPassword.length < 8) {
      throw new BadRequestException('Valid current password and 8+ char new password required');
    }
    const user = await this.prisma.user.findUnique({ where: { id: auth.userId } });
    if (!user || !verifyPassword(body.currentPassword, user.passwordHash)) {
      throw new BadRequestException('Current password is incorrect');
    }
    await this.prisma.user.update({
      where: { id: auth.userId },
      data: { passwordHash: hashPassword(body.newPassword) },
    });
    return { message: 'Password updated successfully.' };
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @Get()
  async listMembers(@CurrentOrg() orgId: string) {
    const memberships = await this.prisma.withWorkspace(orgId, (tx) =>
      tx.membership.findMany({
        where: { organizationId: orgId },
        include: { user: { select: { id: true, name: true, email: true, isActive: true, createdAt: true } } },
        orderBy: { createdAt: 'desc' },
      }),
    );
    return {
      users: memberships.map((m) => ({
        id: m.id,
        userId: m.user.id,
        name: m.user.name,
        email: m.user.email,
        role: mapUserRoleToWorkspaceRole(m.role),
        isActive: m.user.isActive,
        status: m.user.isActive ? 'ACTIVE' : 'DEACTIVATED',
        createdAt: m.user.createdAt.toISOString(),
      })),
    };
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @Post('invite')
  async inviteMember(
    @CurrentAuth() auth: AuthContext,
    @Body() body: { email?: string; role?: 'ADMIN' | 'MANAGER' | 'VIEWER' },
  ) {
    const email = (body.email ?? '').trim().toLowerCase();
    if (!email.includes('@')) throw new BadRequestException('Valid email is required');
    const prismaRole =
      body.role === 'ADMIN' ? UserRole.ADMIN : body.role === 'VIEWER' ? UserRole.VIEWER : UserRole.MEMBER;

    let user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      const tempPassword = crypto.randomBytes(12).toString('hex');
      user = await this.prisma.user.create({
        data: { email, name: email.split('@')[0], passwordHash: hashPassword(tempPassword), isActive: true },
      });
    }

    const membership = await this.prisma.withWorkspace(auth.organizationId, (tx) =>
      tx.membership.upsert({
        where: { organizationId_userId: { organizationId: auth.organizationId, userId: user!.id } },
        update: { role: prismaRole },
        create: { organizationId: auth.organizationId, userId: user!.id, role: prismaRole },
      }),
    );

    await this.auditLogs.record({
      organizationId: auth.organizationId,
      userId: auth.userId,
      action: 'MEMBER_INVITED',
      entityType: 'Membership',
      entityId: membership.id,
      metadata: { role: prismaRole },
    });

    return {
      id: membership.id,
      userId: user.id,
      name: user.name,
      email: user.email,
      role: mapUserRoleToWorkspaceRole(membership.role),
      isActive: user.isActive,
      status: 'ACTIVE',
      createdAt: membership.createdAt.toISOString(),
    };
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @Patch(':id/role')
  async updateRole(
    @CurrentAuth() auth: AuthContext,
    @Param('id') membershipId: string,
    @Body('role') role: 'ADMIN' | 'MANAGER' | 'VIEWER',
  ) {
    const prismaRole =
      role === 'ADMIN' ? UserRole.ADMIN : role === 'VIEWER' ? UserRole.VIEWER : UserRole.MEMBER;

    const updated = await this.prisma.withWorkspace(auth.organizationId, async (tx) => {
      const found = await tx.membership.findFirst({
        where: { id: membershipId, organizationId: auth.organizationId },
      });
      if (!found) throw new NotFoundException('Workspace member not found');
      return tx.membership.update({ where: { id: found.id }, data: { role: prismaRole } });
    });

    return { id: updated.id, role: mapUserRoleToWorkspaceRole(updated.role) };
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @Patch(':id/deactivate')
  async deactivateMember(@CurrentAuth() auth: AuthContext, @Param('id') membershipId: string) {
    await this.prisma.withWorkspace(auth.organizationId, async (tx) => {
      const found = await tx.membership.findFirst({
        where: { id: membershipId, organizationId: auth.organizationId },
      });
      if (!found) throw new NotFoundException('Workspace member not found');
      if (found.userId === auth.userId) {
        throw new BadRequestException('You cannot deactivate your own active account');
      }
      await tx.user.update({ where: { id: found.userId }, data: { isActive: false } });
    });
    return { deactivated: true };
  }
}
