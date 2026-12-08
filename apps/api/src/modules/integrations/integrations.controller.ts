import { Body, Controller, Get, Post, Put } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CurrentOrg } from '../../common/decorators/tenant.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { AllowedSecretKey, IntegrationsService } from './integrations.service';

@Controller('integrations/secrets')
export class IntegrationsController {
  constructor(private readonly integrations: IntegrationsService) {}

  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @Get()
  list(@CurrentOrg() orgId: string) {
    return this.integrations.listMaskedSecrets(orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @Put()
  upsert(
    @CurrentOrg() orgId: string,
    @Body() body: { keyName: string; value: string },
  ) {
    return this.integrations.upsertSecret(orgId, body.keyName, body.value);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @Post('test')
  test(
    @CurrentOrg() orgId: string,
    @Body() body: { keyName: AllowedSecretKey },
  ) {
    return this.integrations.testSecret(orgId, body.keyName);
  }
}
