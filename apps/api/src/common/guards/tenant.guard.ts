import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';

@Injectable()
export class TenantGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const orgId = request.auth?.organizationId ?? request.user?.organizationId;
    if (!orgId) {
      throw new ForbiddenException('Verified organization context is required');
    }
    return true;
  }
}
