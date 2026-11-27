import { IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class UpdateStudioDraftDto {
  @IsString()
  @IsOptional()
  subject?: string;

  @IsString()
  @IsOptional()
  body?: string;

  @IsString()
  @IsOptional()
  approvalStatus?: 'DRAFT' | 'APPROVED' | 'REJECTED';
}

export class SendTestEmailDto {
  @IsString()
  @IsNotEmpty()
  smtpAccountId: string;

  @IsEmail()
  toEmail: string;

  @IsString()
  @IsNotEmpty()
  subject: string;

  @IsString()
  @IsNotEmpty()
  body: string;

  @IsString()
  @IsOptional()
  leadId?: string;
}

export class RegenerateDraftDto {
  @IsString()
  @IsOptional()
  customPromptGuide?: string;
}
