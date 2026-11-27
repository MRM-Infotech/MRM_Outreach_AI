import { IsString, IsNotEmpty, IsEmail, IsInt, IsBoolean, IsOptional, Min, Max } from 'class-validator';

export class CreateSmtpAccountDto {
  @IsString()
  @IsNotEmpty()
  displayName: string;

  @IsString()
  @IsNotEmpty()
  fromName: string;

  @IsEmail()
  @IsNotEmpty()
  fromEmail: string;

  @IsEmail()
  @IsOptional()
  replyToEmail?: string;

  @IsString()
  @IsNotEmpty()
  host: string;

  @IsInt()
  @Min(1)
  @Max(65535)
  port: number = 587;

  @IsBoolean()
  @IsOptional()
  secure?: boolean = false;

  @IsString()
  @IsNotEmpty()
  username: string;

  @IsString()
  @IsNotEmpty()
  password: string;

  @IsInt()
  @Min(1)
  @Max(2000)
  @IsOptional()
  dailyLimit?: number = 200;
}
