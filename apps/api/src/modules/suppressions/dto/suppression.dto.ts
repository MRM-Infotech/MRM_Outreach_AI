import { IsArray, IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateSuppressionDto {
  @IsString()
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsOptional()
  reason?: 'UNSUBSCRIBED' | 'HARD_BOUNCE' | 'COMPLAINT' | 'MANUAL';

  @IsString()
  @IsOptional()
  notes?: string;
}

export class BulkSuppressionDto {
  @IsArray()
  @IsString({ each: true })
  entries: string[];

  @IsString()
  @IsOptional()
  reason?: 'UNSUBSCRIBED' | 'HARD_BOUNCE' | 'COMPLAINT' | 'MANUAL';

  @IsString()
  @IsOptional()
  notes?: string;
}
