import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { SavedViewsService } from './saved-views.service';
import { CreateSavedViewDto, UpdateSavedViewDto } from './dto/saved-view.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

@Controller('saved-views')
@UseGuards(JwtAuthGuard)
export class SavedViewsController {
  constructor(private readonly service: SavedViewsService) {}

  @Get()
  async findAll(@Req() req: any, @Query('entityType') entityType?: string) {
    const orgId = req.user?.organizationId;
    return this.service.findAll(orgId, entityType || 'LEAD');
  }

  @Post()
  async create(@Req() req: any, @Body() dto: CreateSavedViewDto) {
    const orgId = req.user?.organizationId;
    return this.service.create(orgId, dto);
  }

  @Patch(':id')
  async update(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: UpdateSavedViewDto,
  ) {
    const orgId = req.user?.organizationId;
    return this.service.update(id, orgId, dto);
  }

  @Delete(':id')
  async delete(@Req() req: any, @Param('id') id: string) {
    const orgId = req.user?.organizationId;
    return this.service.delete(id, orgId);
  }
}
