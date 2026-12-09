import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  Res,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import type { Response } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { LeadsService } from './leads.service';
import { LeadDiscoveryService } from './services/lead-discovery.service';
import { DeepCrawlerService } from './services/deep-crawler.service';
import { BatchScraperService } from './services/batch-scraper.service';
import { ProExportService } from './services/pro-export.service';
import { CreateLeadDto } from './dto/create-lead.dto';
import { QueryLeadsDto } from './dto/query-leads.dto';
import {
  queryLeadsZodSchema,
  updateLeadZodSchema,
  validateLeadEmailsSchema,
  type QueryLeadsZodDto,
  type UpdateLeadZodDto,
  type ValidateLeadEmailsDto,
} from './dto/leads-zod.schema';
import { CommitImportDto } from './dto/import-lead.dto';
import { CreateLeadActivityDto, UpdateLeadStageDto } from './dto/lead-activity.dto';
import { BulkUpdateStatusDto, BulkDeleteLeadsDto } from './dto/bulk-leads.dto';
import { CurrentAuth, CurrentOrg } from '../../common/decorators/tenant.decorator';
import type { AuthContext } from '../../common/decorators/tenant.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';

@Controller('leads')
export class LeadsController {
  constructor(
    private readonly leadsService: LeadsService,
    private readonly leadDiscoveryService: LeadDiscoveryService,
    private readonly deepCrawlerService: DeepCrawlerService,
    private readonly batchScraperService: BatchScraperService,
    private readonly proExportService: ProExportService,
  ) {}

  @Get()
  findAll(
    @Query(new ZodValidationPipe(queryLeadsZodSchema)) query: QueryLeadsZodDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.leadsService.findAll(query, auth.organizationId, auth.role);
  }

  // --- Static routes placed ABOVE :id to prevent Express route hijacking ---

  @Get('batches')
  listBatches(@CurrentOrg() orgId: string) {
    return this.proExportService.listBatches(orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post('enrich-deep')
  enrichDeep(
    @Body()
    body: {
      leadIds?: string[];
      urls?: string[];
      niche?: string;
      location?: string;
      batchTag?: string;
    },
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.deepCrawlerService.enrichLeadsBatch(auth.organizationId, auth.userId, body);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post('scrape/plan')
  planBatchScrape(@Body() body: any) {
    return this.batchScraperService.buildGridPlan(body);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post('scrape/chunk')
  runScrapeChunk(@Body() body: any, @CurrentAuth() auth: AuthContext) {
    return this.batchScraperService.executeChunk(auth.organizationId, auth.userId, body);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Get('export/pro')
  async exportPro(
    @Query() query: any,
    @CurrentAuth() auth: AuthContext,
    @Res() res: Response,
  ) {
    const leadIds = query.leadIds ? String(query.leadIds).split(',').filter(Boolean) : undefined;
    const file = await this.proExportService.generateProExport(auth.organizationId, {
      ...query,
      leadIds,
    });
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
    return res.status(200).send(file.buffer);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post('generate-icebreakers')
  generateIcebreakers(
    @Body() body: { leadIds?: string[]; batchTag?: string; limit?: number },
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.leadsService.generateIcebreakers(auth.organizationId, body);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post('export/google-sheets')
  pushToGoogleSheets(@Body() body: any, @CurrentAuth() auth: AuthContext) {
    return this.leadsService.pushLeadsToGoogleSheets(auth.organizationId, body);
  }

  @Get('filters/options')
  getFilterOptions(@CurrentOrg() orgId: string) {
    return this.leadsService.getFilterOptions(orgId);
  }

  @Get('stats')
  getStats(@CurrentAuth() auth: AuthContext) {
    return this.leadsService.getStats(auth.organizationId, auth.role);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post('new-session')
  startNewSession(@CurrentAuth() auth: AuthContext) {
    return this.leadsService.startNewSession(auth.organizationId, auth.userId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post('discover')
  discoverLeads(
    @Body() body: { prompt?: string; niche: string; location: string; limit?: number; targetUrls?: string[] },
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.leadDiscoveryService.discoverAndSaveLeads(auth.organizationId, auth.userId, body);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Get('export')
  async exportLeads(
    @Query(new ZodValidationPipe(queryLeadsZodSchema)) query: QueryLeadsZodDto,
    @Query('leadIds') leadIdsStr?: string,
    @Query('format') format: 'xlsx' | 'csv' = 'csv',
    @Query('niche') niche?: string,
    @CurrentAuth() auth?: AuthContext,
    @Res() res?: Response,
  ) {
    const leadIds = leadIdsStr ? leadIdsStr.split(',').filter(Boolean) : undefined;
    const effectiveQuery = niche ? { ...query, category: niche } : query;

    if (format === 'xlsx') {
      const buffer = await this.leadsService.exportXlsx(
        effectiveQuery,
        leadIds,
        auth?.organizationId,
        auth?.userId,
      );
      if (res) {
        res.setHeader(
          'Content-Type',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        );
        res.setHeader('Content-Disposition', 'attachment; filename="mrm-outreach-leads.xlsx"');
        return res.status(200).send(buffer);
      }
      return buffer;
    }

    const csvData = await this.leadsService.exportCsv(
      effectiveQuery,
      leadIds,
      auth?.organizationId,
      auth?.userId,
    );

    if (res) {
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="mrm-outreach-leads.csv"');
      return res.status(200).send(`\uFEFF${csvData}`);
    }
    return csvData;
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post('bulk/status')
  bulkUpdateStatus(
    @Body() dto: BulkUpdateStatusDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.leadsService.bulkUpdateStatus(dto, auth.organizationId, auth.userId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN)
  @Post('bulk/delete')
  bulkRemove(
    @Body() dto: BulkDeleteLeadsDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.leadsService.bulkRemove(dto, auth.organizationId, auth.userId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post('validate-emails')
  validateEmails(
    @Body(new ZodValidationPipe(validateLeadEmailsSchema)) dto: ValidateLeadEmailsDto,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.leadsService.validateLeadEmails(
      auth.organizationId,
      dto.leadIds,
      auth.userId,
    );
  }

  @Get(':id')
  findOne(
    @Param('id') id: string,
    @CurrentAuth() auth: AuthContext,
  ) {
    return this.leadsService.findOne(id, auth.organizationId, auth.role);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post()
  create(
    @Body() createLeadDto: CreateLeadDto,
    @CurrentOrg() orgId: string,
  ) {
    return this.leadsService.create(createLeadDto, orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateLeadZodSchema)) updateLeadDto: UpdateLeadZodDto,
    @CurrentOrg() orgId: string,
  ) {
    return this.leadsService.update(id, updateLeadDto, orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Delete(':id')
  remove(
    @Param('id') id: string,
    @CurrentOrg() orgId: string,
  ) {
    return this.leadsService.remove(id, orgId);
  }

  // --- CSV Import Endpoints ---

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post('import/preview')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
      fileFilter: (_req, file, cb) => {
        if (!file.originalname.match(/\.(csv|xlsx)$/i)) {
          return cb(new BadRequestException('Only .csv and .xlsx files are supported'), false);
        }
        cb(null, true);
      },
    }),
  )
  previewCsvImport(
    @UploadedFile() file: { buffer: Buffer; originalname: string },
    @CurrentOrg() orgId: string,
  ) {
    if (!file || !file.buffer) {
      throw new BadRequestException('Please upload a valid CSV or XLSX file');
    }
    return this.leadsService.previewCsvImport(file.buffer, orgId, file.originalname);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post('import/commit')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        if (!file.originalname.match(/\.(csv|xlsx)$/i)) {
          return cb(new BadRequestException('Only .csv and .xlsx files are supported'), false);
        }
        cb(null, true);
      },
    }),
  )
  commitCsvImport(
    @UploadedFile() file: { buffer: Buffer; originalname: string } | undefined,
    @Body() dto: any,
    @CurrentAuth() auth: AuthContext,
  ) {
    if (file && file.buffer) {
      return this.leadsService.commitUploadedImport(
        file.buffer,
        file.originalname,
        dto?.mapping,
        auth.organizationId,
        auth.userId,
      );
    }
    return this.leadsService.commitCsvImport(dto as CommitImportDto, auth.organizationId);
  }

  // --- Kanban Stage Transitions & Timeline Activities ---

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Patch(':id/stage')
  updateStage(
    @Param('id') id: string,
    @Body() dto: UpdateLeadStageDto,
    @CurrentOrg() orgId: string,
  ) {
    return this.leadsService.updateStage(id, dto, orgId);
  }

  @Get(':id/activities')
  getActivities(
    @Param('id') id: string,
    @CurrentOrg() orgId: string,
  ) {
    return this.leadsService.getActivities(id, orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Post(':id/activities')
  createActivity(
    @Param('id') id: string,
    @Body() dto: CreateLeadActivityDto,
    @CurrentOrg() orgId: string,
  ) {
    return this.leadsService.createActivity(id, dto, orgId);
  }

  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.MEMBER)
  @Patch('activities/:activityId/toggle')
  toggleActivityComplete(
    @Param('activityId') activityId: string,
    @CurrentOrg() orgId: string,
  ) {
    return this.leadsService.toggleActivityComplete(activityId, orgId);
  }
}
