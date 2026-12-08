import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { z } from 'zod';
import { Public } from '../../common/decorators/public.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';

const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  message: z.string().trim().min(5).max(2000),
});

const dataDeletionSchema = z.object({
  email: z.string().trim().email(),
  reason: z.string().trim().max(500).optional(),
});

@Controller('public')
export class PublicIntakeController {
  @Public()
  @Post('contact')
  @HttpCode(HttpStatus.ACCEPTED)
  submitContact(@Body(new ZodValidationPipe(contactSchema)) dto: z.infer<typeof contactSchema>) {
    return {
      accepted: true,
      ticketId: `cnt_${Date.now()}`,
      email: dto.email,
    };
  }

  @Public()
  @Post('data-deletion')
  @HttpCode(HttpStatus.ACCEPTED)
  requestDataDeletion(
    @Body(new ZodValidationPipe(dataDeletionSchema)) dto: z.infer<typeof dataDeletionSchema>,
  ) {
    return {
      accepted: true,
      requestId: `del_${Date.now()}`,
      email: dto.email,
    };
  }
}
