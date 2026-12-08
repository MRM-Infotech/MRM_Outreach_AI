import { IsString, IsNotEmpty, IsOptional, IsArray, IsInt, Min, Max } from 'class-validator';

export class CreateCampaignDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  smtpAccountId?: string;

  @IsString()
  @IsOptional()
  aiPromptGuide?: string;

  @IsInt()
  @Min(1)
  @Max(500)
  @IsOptional()
  dailyLimit?: number = 50;

  @IsString()
  @IsOptional()
  sendingAccountId?: string;

  @IsOptional()
  filters?: {
    websiteClass?: string;
    includeRiskyEmails?: boolean;
    status?: string;
  };

  @IsArray()
  @IsOptional()
  leadIds?: string[];
}

export class UpdateEmailDraftDto {
  @IsString()
  @IsNotEmpty()
  subject: string;

  @IsString()
  @IsNotEmpty()
  body: string;
}
