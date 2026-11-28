import { IsString, IsNotEmpty, IsOptional, IsBoolean, IsArray } from 'class-validator';

export class CreateServiceOfferingDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsOptional()
  slug?: string;

  @IsString()
  @IsOptional()
  category?: string;

  @IsString()
  @IsNotEmpty()
  description: string;

  @IsArray()
  @IsOptional()
  idealPainPoints?: string[];

  @IsArray()
  @IsOptional()
  targetIndustries?: string[];

  @IsArray()
  @IsOptional()
  keywords?: string[];

  @IsString()
  @IsOptional()
  startingPrice?: string;

  @IsString()
  @IsOptional()
  pitchAngle?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class UpdateServiceOfferingDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  slug?: string;

  @IsString()
  @IsOptional()
  category?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsArray()
  @IsOptional()
  idealPainPoints?: string[];

  @IsArray()
  @IsOptional()
  targetIndustries?: string[];

  @IsArray()
  @IsOptional()
  keywords?: string[];

  @IsString()
  @IsOptional()
  startingPrice?: string;

  @IsString()
  @IsOptional()
  pitchAngle?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
