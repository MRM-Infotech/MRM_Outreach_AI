import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers['authorization'];

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing or invalid authorization token');
    }

    const token = authHeader.slice(7);
    const secret = process.env.JWT_SECRET || 'mrm-outreach-dev-secret-change-in-prod-32chars';

    try {
      const payload = jwt.verify(token, secret) as {
        sub: string;
        email: string;
        organizationId: string;
      };
      request.user = {
        id: payload.sub,
        email: payload.email,
        organizationId: payload.organizationId,
      };
      return true;
    } catch {
      throw new UnauthorizedException('Session expired or invalid token');
    }
  }
}
