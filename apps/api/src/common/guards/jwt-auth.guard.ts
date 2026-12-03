import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
  InternalServerErrorException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as jwt from 'jsonwebtoken';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

interface JwtPayload {
  sub: string;
  email?: string;
  organizationId?: string;
  workspaceId?: string;
  iss?: string;
  aud?: string;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  organizationId: string;
  role: UserRole;
}

function extractCookieToken(cookieHeader?: string): string | undefined {
  if (!cookieHeader) return undefined;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const name = pair.slice(0, idx).trim();
    if (name === 'access_token') {
      const value = pair.slice(idx + 1).trim();
      return value ? decodeURIComponent(value) : undefined;
    }
  }
  return undefined;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();

    // Prefer HttpOnly cookie; fallback to Bearer token for API clients
    const cookieToken =
      (request.cookies?.access_token as string | undefined) ??
      extractCookieToken(request.headers?.cookie);
    const authHeader = request.headers?.authorization as string | undefined;
    const bearerToken = authHeader?.startsWith('Bearer ')
      ? authHeader.slice(7)
      : undefined;
    const token = cookieToken ?? bearerToken;

    if (!token) {
      throw new UnauthorizedException('Authentication required');
    }

    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < 32) {
      throw new InternalServerErrorException('Server auth configuration error');
    }

    let payload: JwtPayload;
    try {
      payload = jwt.verify(token, secret, {
        algorithms: ['HS256'],
        issuer: 'mrm-outreach-ai',
        audience: 'mrm-outreach-web',
      }) as JwtPayload;
    } catch {
      throw new UnauthorizedException('Invalid or expired session');
    }

    const organizationId = payload.organizationId ?? payload.workspaceId;
    if (!payload.sub || !organizationId) {
      throw new UnauthorizedException('Invalid or expired session');
    }

    // Never trust client-supplied organizationId/workspaceId/role: verify active membership in DB
    const membership = await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.membership.findUnique({
        where: {
          organizationId_userId: {
            organizationId,
            userId: payload.sub,
          },
        },
        select: {
          organizationId: true,
          userId: true,
          role: true,
          user: { select: { isActive: true, email: true } },
          organization: { select: { isActive: true } },
        },
      }),
    );

    if (
      !membership ||
      !membership.user.isActive ||
      !membership.organization.isActive
    ) {
      throw new ForbiddenException('Workspace access denied');
    }

    request.auth = {
      userId: membership.userId,
      organizationId: membership.organizationId,
      workspaceId: membership.organizationId,
      role: membership.role,
    };

    request.user = {
      id: membership.userId,
      email: membership.user.email,
      organizationId: membership.organizationId,
      role: membership.role,
    } satisfies AuthenticatedUser;

    return true;
  }
}
