import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  Headers,
  Res,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import type { Response } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { LeadsService } from './leads.service';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
import { QueryLeadsDto } from './dto/query-leads.dto';
import { CommitImportDto } from './dto/import-lead.dto';
import { CreateLeadActivityDto, UpdateLeadStageDto } from './dto/lead-activity.dto';
import { BulkUpdateStatusDto, BulkDeleteLeadsDto } from './dto/bulk-leads.dto';

@Controller('leads')
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  @Get()
  findAll(
    @Query() query: QueryLeadsDto,
    @Headers('x-organization-id') orgId?: string,
  ) {
    return this.leadsService.findAll(query, orgId);
  }

  // --- Static routes placed ABOVE :id to prevent Express route hijacking ---

  @Get('filters/options')
  getFilterOptions(@Headers('x-organization-id') orgId?: string) {
    return this.leadsService.getFilterOptions(orgId);
  }

  @Get('export')
  async exportCsv(
    @Query() query: QueryLeadsDto,
    @Query('leadIds') leadIdsStr?: string,
    @Headers('x-organization-id') orgId?: string,
    @Res() res?: Response,
  ) {
    const leadIds = leadIdsStr ? leadIdsStr.split(',').filter(Boolean) : undefined;
    const csvData = await this.leadsService.exportCsv(query, leadIds, orgId);

    if (res) {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="mrm-outreach-leads.csv"');
      return res.status(200).send(csvData);
    }
    return csvData;
  }

  @Post('bulk/status')
  bulkUpdateStatus(
    @Body() dto: BulkUpdateStatusDto,
    @Headers('x-organization-id') orgId?: string,
  ) {
    return this.leadsService.bulkUpdateStatus(dto, orgId);
  }

  @Post('bulk/delete')
  bulkRemove(
    @Body() dto: BulkDeleteLeadsDto,
    @Headers('x-organization-id') orgId?: string,
  ) {
    return this.leadsService.bulkRemove(dto, orgId);
  }

  @Get(':id')
  findOne(
    @Param('id') id: string,
    @Headers('x-organization-id') orgId?: string,
  ) {
    return this.leadsService.findOne(id, orgId);
  }

  @Post()
  create(
    @Body() createLeadDto: CreateLeadDto,
    @Headers('x-organization-id') orgId?: string,
  ) {
    return this.leadsService.create(createLeadDto, orgId);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateLeadDto: UpdateLeadDto,
    @Headers('x-organization-id') orgId?: string,
  ) {
    return this.leadsService.update(id, updateLeadDto, orgId);
  }

  @Delete(':id')
  remove(
    @Param('id') id: string,
    @Headers('x-organization-id') orgId?: string,
  ) {
    return this.leadsService.remove(id, orgId);
  }

  // --- CSV Import Endpoints ---

  @Post('import/preview')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
      fileFilter: (req, file, cb) => {
        if (!file.originalname.match(/\.(csv)$/i)) {
          return cb(new BadRequestException('Only .csv files are supported'), false);
        }
        cb(null, true);
      },
    }),
  )
  previewCsvImport(
    @UploadedFile() file: { buffer: Buffer; originalname: string },
    @Headers('x-organization-id') orgId?: string,
  ) {
    if (!file || !file.buffer) {
      throw new BadRequestException('Please upload a valid CSV file');
    }
    return this.leadsService.previewCsvImport(file.buffer, orgId);
  }

  @Post('import/commit')
  commitCsvImport(
    @Body() dto: CommitImportDto,
    @Headers('x-organization-id') orgId?: string,
  ) {
    return this.leadsService.commitCsvImport(dto, orgId);
  }

  // --- Kanban Stage Transitions & Timeline Activities ---

  @Patch(':id/stage')
  updateStage(
    @Param('id') id: string,
    @Body() dto: UpdateLeadStageDto,
    @Headers('x-organization-id') orgId?: string,
  ) {
    return this.leadsService.updateStage(id, dto, orgId);
  }

  @Get(':id/activities')
  getActivities(
    @Param('id') id: string,
    @Headers('x-organization-id') orgId?: string,
  ) {
    return this.leadsService.getActivities(id, orgId);
  }

  @Post(':id/activities')
  createActivity(
    @Param('id') id: string,
    @Body() dto: CreateLeadActivityDto,
    @Headers('x-organization-id') orgId?: string,
  ) {
    return this.leadsService.createActivity(id, dto, orgId);
  }

  @Patch('activities/:activityId/toggle')
  toggleActivityComplete(@Param('activityId') activityId: string) {
    return this.leadsService.toggleActivityComplete(activityId);
  }
}
