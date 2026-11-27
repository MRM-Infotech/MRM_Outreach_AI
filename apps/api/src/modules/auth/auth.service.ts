import { Injectable, ConflictException, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RegisterDto, LoginDto } from './dto/auth.dto';
import { hashPassword, verifyPassword } from '../../common/utils/password.util';
import * as jwt from 'jsonwebtoken';

@Injectable()
export class AuthService {
  private readonly jwtSecret = process.env.JWT_SECRET || 'mrm-outreach-dev-secret-change-in-prod-32chars';

  constructor(private readonly prisma: PrismaService) {}

  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new ConflictException('Email already registered');
    }

    const orgName = dto.organizationName?.trim() || `${dto.name.trim()}'s Workspace`;
    const randomSuffix = Math.random().toString(36).substring(2, 6);
    const slugBase = orgName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const slug = `${slugBase || 'org'}-${randomSuffix}`;

    const organization = await this.prisma.organization.create({
      data: {
        name: orgName,
        slug,
      },
    });

    const passwordHash = hashPassword(dto.password);

    const user = await this.prisma.user.create({
      data: {
        name: dto.name.trim(),
        email,
        passwordHash,
        memberships: {
          create: {
            organizationId: organization.id,
            role: 'OWNER',
          },
        },
      },
    });

    const accessToken = jwt.sign(
      {
        sub: user.id,
        email: user.email,
        organizationId: organization.id,
      },
      this.jwtSecret,
      { expiresIn: '7d' }
    );

    return {
      accessToken,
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

    const user = await this.prisma.user.findUnique({
      where: { email },
      include: {
        memberships: {
          include: {
            organization: true,
          },
        },
      },
    });

    const isValidPassword = user
      ? verifyPassword(dto.password, user.passwordHash)
      : verifyPassword(dto.password, '00:00');

    if (!user || !isValidPassword) {
      throw new UnauthorizedException('Invalid email or password');
    }

    let organization = user.memberships[0]?.organization;
    if (!organization) {
      organization = await this.prisma.organization.create({
        data: {
          name: `${user.name}'s Organization`,
          slug: `${user.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Math.random().toString(36).substring(2, 6)}`,
          memberships: {
            create: {
              userId: user.id,
              role: 'OWNER',
            },
          },
        },
      });
    }

    const accessToken = jwt.sign(
      {
        sub: user.id,
        email: user.email,
        organizationId: organization.id,
      },
      this.jwtSecret,
      { expiresIn: '7d' }
    );

    return {
      accessToken,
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

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        memberships: {
          include: {
            organization: true,
          },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      organization: user.memberships[0]?.organization || null,
      memberships: user.memberships.map((m) => ({
        id: m.id,
        role: m.role,
        organizationId: m.organizationId,
        organizationName: m.organization.name,
      })),
    };
  }
}
