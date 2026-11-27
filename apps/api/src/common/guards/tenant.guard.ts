import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';

@Injectable()
export class TenantGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const orgId = request.headers['x-organization-id'] || request.user?.organizationId;
    if (!orgId) {
      throw new ForbiddenException('Organization context (x-organization-id) is required');
    }
    return true;
  }
}
