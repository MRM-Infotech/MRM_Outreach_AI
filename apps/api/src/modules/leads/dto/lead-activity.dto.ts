import { IsEnum, IsNotEmpty, IsOptional, IsString, IsDateString } from 'class-validator';
import { ActivityType, LeadStatus } from '@prisma/client';

export class UpdateLeadStageDto {
  @IsEnum(LeadStatus)
  @IsNotEmpty()
  status: LeadStatus;
}

export class CreateLeadActivityDto {
  @IsEnum(ActivityType)
  @IsNotEmpty()
  type: ActivityType;

  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  @IsOptional()
  content?: string;

  @IsDateString()
  @IsOptional()
  dueDate?: string;
}
