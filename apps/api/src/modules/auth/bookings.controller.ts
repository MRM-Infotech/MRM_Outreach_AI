import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { IsEmail, IsOptional, IsString } from 'class-validator';
import { Public } from '../../common/decorators/public.decorator';
import { MailService } from './mail.service';

export class BookingNotifyDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsEmail()
  @IsOptional()
  email?: string;

  @IsString()
  @IsOptional()
  phone?: string;

  @IsString()
  @IsOptional()
  service?: string;

  @IsString()
  @IsOptional()
  preferredDate?: string;

  @IsString()
  @IsOptional()
  notes?: string;
}

@Controller('bookings')
export class BookingsController {
  constructor(private readonly mailService: MailService) {}

  @Public()
  @Post()
  @HttpCode(HttpStatus.OK)
  async create(@Body() dto: BookingNotifyDto) {
    await this.mailService.sendBookingNotification(dto);
    return { success: true, message: 'Booking notification sent.' };
  }

  @Public()
  @Post('notify')
  @HttpCode(HttpStatus.OK)
  async notify(@Body() dto: BookingNotifyDto) {
    await this.mailService.sendBookingNotification(dto);
    return { success: true, message: 'Booking notification sent.' };
  }
}
