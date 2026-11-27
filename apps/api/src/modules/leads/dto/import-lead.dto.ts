import { IsEnum, IsArray, ValidateNested, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';

export class ImportLeadRowDataDto {
  businessName: string;
  businessEmail?: string;
  website?: string;
  facebookUrl?: string;
  businessPhone?: string;
  businessCategory?: string;
  location?: string;
  country?: string;
  state?: string;
  city?: string;
  postalCode?: string;
  problem?: string;
}

export class ImportPreviewRowDto {
  rowNumber: number;
  data: ImportLeadRowDataDto;
  status: 'NEW' | 'DUPLICATE_DB' | 'DUPLICATE_FILE' | 'INVALID';
  reason?: string;
  existingLeadId?: string;
  normalizedEmail?: string | null;
  normalizedDomain?: string | null;
}

export enum DuplicateStrategy {
  SKIP = 'SKIP',
  UPDATE_EMPTY = 'UPDATE_EMPTY',
}

export class CommitImportDto {
  @IsEnum(DuplicateStrategy)
  duplicateStrategy: DuplicateStrategy = DuplicateStrategy.SKIP;

  @IsArray()
  rows: ImportPreviewRowDto[];
}
