import { Module } from '@nestjs/common';
import { OrganizationsService } from './organizations.service';
import { OrganizationsController } from './organizations.controller';
import { WorkspaceController } from './workspace.controller';
import { PublicIntakeController } from './public-intake.controller';

@Module({
  controllers: [OrganizationsController, WorkspaceController, PublicIntakeController],
  providers: [OrganizationsService],
  exports: [OrganizationsService],
})
export class OrganizationsModule {}
