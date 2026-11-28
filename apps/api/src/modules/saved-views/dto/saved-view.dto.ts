import { IsString, IsNotEmpty, IsOptional, IsBoolean, IsObject } from 'class-validator';

export class CreateSavedViewDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsOptional()
  entityType?: string; // 'LEAD' | 'CAMPAIGN'

  @IsObject()
  filters: Record<string, any>;

  @IsOptional()
  visibleColumns?: string[];

  @IsBoolean()
  @IsOptional()
  isDefault?: boolean;
}

export class UpdateSavedViewDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsObject()
  @IsOptional()
  filters?: Record<string, any>;

  @IsOptional()
  visibleColumns?: string[];

  @IsBoolean()
  @IsOptional()
  isDefault?: boolean;
}
