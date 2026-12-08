import {
  Injectable,
  BadRequestException,
  ConflictException,
  UnauthorizedException,
  ForbiddenException,
  InternalServerErrorException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import * as jwt from 'jsonwebtoken';
import { PrismaService } from '../../prisma/prisma.service';
import { MailService } from './mail.service';
import { RegisterDto, LoginDto, VerifyOtpDto, ResendOtpDto } from './dto/auth.dto';
import { hashPassword, verifyPassword } from '../../common/utils/password.util';
import {
  mapUserRoleToWorkspaceRole,
  WORKSPACE_ROLE_PERMISSIONS,
} from '../../common/utils/permissions.util';

interface PendingOtpEntry {
  otp: string;
  expiresAt: number;
  lastSentAt: number;
  userId: string;
  organizationId: string;
}

@Injectable()
export class AuthService {
  private readonly otpStore = new Map<string, PendingOtpEntry>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {}

  private generateAndStoreOtp(email: string, userId: string, organizationId: string): string {
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    this.otpStore.set(email.trim().toLowerCase(), {
      otp,
      expiresAt: Date.now() + 5 * 60_000,
      lastSentAt: Date.now(),
      userId,
      organizationId,
    });
    return otp;
  }

  private getJwtSecret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < 32) {
      throw new InternalServerErrorException('Server auth configuration error');
    }
    return secret;
  }

  private signAccessToken(userId: string, email: string, organizationId: string): string {
    const secret = this.getJwtSecret();
    return jwt.sign(
      {
        sub: userId,
        email,
        organizationId,
        workspaceId: organizationId,
      },
      secret,
      {
        algorithm: 'HS256',
        issuer: 'mrm-outreach-ai',
        audience: 'mrm-outreach-web',
        expiresIn: '7d',
      },
    );
  }

  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new ConflictException('Email already registered');
    }

    const orgName = dto.organizationName?.trim() || `${dto.name.trim()}'s Workspace`;
    const randomSuffix = crypto.randomBytes(3).toString('hex');
    const slugBase = orgName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const slug = `${slugBase || 'org'}-${randomSuffix}`;
    const passwordHash = hashPassword(dto.password);

    const { organization, user } = await this.prisma.$transaction(async (tx) => {
      const createdOrg = await tx.organization.create({
        data: {
          name: orgName,
          slug,
        },
      });

      await tx.$executeRaw`SELECT set_config('app.current_workspace_id', ${createdOrg.id}, true)`;

      const createdUser = await tx.user.create({
        data: {
          name: dto.name.trim(),
          email,
          passwordHash,
          memberships: {
            create: {
              organizationId: createdOrg.id,
              role: 'OWNER',
            },
          },
        },
      });

      return { organization: createdOrg, user: createdUser };
    });

    const accessToken = this.signAccessToken(user.id, user.email, organization.id);
    const workspaceRole = mapUserRoleToWorkspaceRole('OWNER');

    return {
      accessToken,
      workspaceRole,
      permissions: [...WORKSPACE_ROLE_PERMISSIONS[workspaceRole]],
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
      organization: {
        id: organization.id,
        name: organization.name,
        slug: organization.slug,
      },
    };
  }

  async login(dto: LoginDto) {
    const email = dto.email.trim().toLowerCase();

    const userRecord = await this.prisma.user.findUnique({
      where: { email },
    });

    const isValidPassword = userRecord
      ? verifyPassword(dto.password, userRecord.passwordHash)
      : verifyPassword(dto.password, '00:00');

    if (!userRecord || !isValidPassword) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!userRecord.isActive) {
      throw new ForbiddenException('Workspace access denied');
    }

    const user = await this.prisma.withUser(userRecord.id, (tx) =>
      tx.user.findUniqueOrThrow({
        where: { id: userRecord.id },
        include: {
          memberships: {
            include: {
              organization: true,
            },
          },
        },
      }),
    );

    let organization = user.memberships.find((m) => m.organization.isActive)?.organization;
    if (!organization && user.memberships.length > 0) {
      throw new ForbiddenException('Workspace access denied');
    }

    if (!organization) {
      const randomSuffix = crypto.randomBytes(3).toString('hex');
      const slugBase = user.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      organization = await this.prisma.$transaction(async (tx) => {
        const createdOrg = await tx.organization.create({
          data: {
            name: `${user.name}'s Organization`,
            slug: `${slugBase || 'org'}-${randomSuffix}`,
          },
        });
        await tx.$executeRaw`SELECT set_config('app.current_workspace_id', ${createdOrg.id}, true)`;
        await tx.membership.create({
          data: {
            organizationId: createdOrg.id,
            userId: user.id,
            role: 'OWNER',
          },
        });
        return createdOrg;
      });
    }

    const accessToken = this.signAccessToken(user.id, user.email, organization.id);
    const activeMembership = user.memberships.find((m) => m.organizationId === organization.id);
    const workspaceRole = mapUserRoleToWorkspaceRole(activeMembership?.role ?? 'OWNER');

    return {
      accessToken,
      workspaceRole,
      permissions: [...WORKSPACE_ROLE_PERMISSIONS[workspaceRole]],
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
      organization: {
        id: organization.id,
        name: organization.name,
        slug: organization.slug,
      },
    };
  }

  async initiateRegisterOtp(dto: RegisterDto) {
    const session = await this.register(dto);
    const email = session.user.email.toLowerCase();
    const otp = this.generateAndStoreOtp(email, session.user.id, session.organization.id);
    await this.mailService.sendOtpEmail(email, otp);
    return {
      requiresOtp: true,
      email,
      expiresIn: 60,
    };
  }

  async initiateLoginOtp(dto: LoginDto) {
    const session = await this.login(dto);
    const email = session.user.email.toLowerCase();
    const otp = this.generateAndStoreOtp(email, session.user.id, session.organization.id);
    await this.mailService.sendOtpEmail(email, otp);
    return {
      requiresOtp: true,
      email,
      expiresIn: 60,
    };
  }

  async verifyOtp(dto: VerifyOtpDto) {
    const email = dto.email.trim().toLowerCase();
    const entry = this.otpStore.get(email);
    if (!entry || Date.now() > entry.expiresAt || entry.otp !== dto.otp.trim()) {
      throw new BadRequestException('OTP expired or invalid');
    }

    this.otpStore.delete(email);
    await this.prisma.user
      .update({
        where: { id: entry.userId },
        data: { emailVerifiedAt: new Date() },
      })
      .catch(() => null);

    const profile = await this.getProfile(entry.userId, entry.organizationId);
    const accessToken = this.signAccessToken(entry.userId, email, entry.organizationId);
    return {
      accessToken,
      success: true,
      ...profile,
    };
  }

  async resendOtp(dto: ResendOtpDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = this.otpStore.get(email);
    if (existing && Date.now() - existing.lastSentAt < 60_000) {
      const waitSec = Math.ceil((60_000 - (Date.now() - existing.lastSentAt)) / 1000);
      throw new BadRequestException(`Please wait ${waitSec} seconds before requesting a new OTP.`);
    }

    let userId = existing?.userId;
    let organizationId = existing?.organizationId;

    if (!userId || !organizationId) {
      const user = await this.prisma.user.findUnique({
        where: { email },
        include: { memberships: { include: { organization: true } } },
      });
      if (!user || !user.isActive) {
        throw new BadRequestException('No active account found for this email');
      }
      const org = user.memberships.find((m) => m.organization.isActive)?.organization;
      if (!org) {
        throw new BadRequestException('No active workspace found for this account');
      }
      userId = user.id;
      organizationId = org.id;
    }

    const otp = this.generateAndStoreOtp(email, userId, organizationId);
    await this.mailService.sendOtpEmail(email, otp);
    return {
      success: true,
      expiresIn: 60,
    };
  }

  async getProfile(userId: string, organizationId?: string) {
    const user = await this.prisma.withUser(userId, (tx) =>
      tx.user.findUnique({
        where: { id: userId },
        include: {
          memberships: {
            include: {
              organization: true,
            },
          },
        },
      }),
    );

    if (!user || !user.isActive) {
      throw new UnauthorizedException('User not found');
    }

    const activeMembership =
      (organizationId
        ? user.memberships.find((m) => m.organizationId === organizationId)
        : undefined) ?? user.memberships[0];

    const workspaceRole = mapUserRoleToWorkspaceRole(activeMembership?.role);

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      workspaceRole,
      permissions: [...WORKSPACE_ROLE_PERMISSIONS[workspaceRole]],
      organization: activeMembership?.organization || null,
      memberships: user.memberships.map((m) => ({
        id: m.id,
        role: m.role,
        organizationId: m.organizationId,
        organizationName: m.organization.name,
      })),
    };
  }
}
