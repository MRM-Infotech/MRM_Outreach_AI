import { IsArray, IsEnum, IsNotEmpty, IsString } from 'class-validator';
import { LeadStatus } from '@prisma/client';

export class BulkUpdateStatusDto {
  @IsArray()
  @IsString({ each: true })
  @IsNotEmpty()
  leadIds: string[];

  @IsEnum(LeadStatus)
  status: LeadStatus;
}

export class BulkDeleteLeadsDto {
  @IsArray()
  @IsString({ each: true })
  @IsNotEmpty()
  leadIds: string[];
}
