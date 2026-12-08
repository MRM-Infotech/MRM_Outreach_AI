import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { BookingsController } from './bookings.controller';
import { MailService } from './mail.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

@Module({
  imports: [PrismaModule],
  controllers: [AuthController, BookingsController],
  providers: [AuthService, MailService, JwtAuthGuard],
  exports: [AuthService, MailService, JwtAuthGuard],
})
export class AuthModule {}
