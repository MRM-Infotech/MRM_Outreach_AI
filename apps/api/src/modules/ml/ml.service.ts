import { Injectable, Logger, NotFoundException, OnModuleInit, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { WebsiteAuditService } from '../website-audit/website-audit.service';
import {
  predictLogisticRegression,
  trainLogisticRegression,
  TrainedLogisticModel,
} from './algorithms/logistic-regression.model';
import {
  predictRandomForest,
  trainRandomForest,
  TrainedRandomForest,
} from './algorithms/random-forest.model';
import { runKMeans } from './algorithms/kmeans.model';
import {
  predictTfidfClassifier,
  trainTfidfClassifier,
  TfidfClassifierModel,
} from './algorithms/tfidf-classifier.model';
import { AssigneeCandidate, runRoundRobinSequence } from './algorithms/round-robin.algorithm';
import { evaluateBinaryClassifier } from './evaluation/metrics.util';

const FEATURE_NAMES = [
  'has_website',
  'has_ssl',
  'mobile_friendly',
  'perf_score',
  'seo_score',
  'valid_email',
  'has_phone',
];

interface OrgModelBundle {
  logisticModel: TrainedLogisticModel;
  forestModel: TrainedRandomForest;
  tfidfModel: TfidfClassifierModel;
  lastTrainedAt: string;
  lastMetrics: Record<string, unknown>;
}

@Injectable()
export class MlService implements OnModuleInit {
  private readonly logger = new Logger(MlService.name);
  private readonly orgModelCache = new Map<string, OrgModelBundle>();
  private logisticModel: TrainedLogisticModel | null = null;
  private forestModel: TrainedRandomForest | null = null;
  private tfidfModel: TfidfClassifierModel | null = null;
  private lastTrainedAt: string | null = null;
  private lastMetrics: Record<string, unknown> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly websiteAuditService?: WebsiteAuditService,
  ) {}

  async onModuleInit() {
    try {
      const saved = await this.prisma.mlModelState.findMany({
        where: { algorithm: 'WORKSPACE_BUNDLE' },
      });
      for (const row of saved) {
        const bundle = row.weightsJson as unknown as OrgModelBundle | null;
        if (bundle?.logisticModel && bundle?.forestModel && bundle?.tfidfModel) {
          this.orgModelCache.set(row.organizationId, bundle);
          this.logisticModel = bundle.logisticModel;
          this.forestModel = bundle.forestModel;
          this.tfidfModel = bundle.tfidfModel;
          this.lastTrainedAt = bundle.lastTrainedAt ?? row.updatedAt.toISOString();
          this.lastMetrics = bundle.lastMetrics ?? null;
        }
      }
    } catch (err: any) {
      this.logger.warn(`Skipping initial ML model preload: ${err?.message || 'unavailable'}`);
    }
  }

  private async ensureOrgModels(organizationId: string): Promise<OrgModelBundle> {
    const cached = this.orgModelCache.get(organizationId);
    if (cached) return cached;

    try {
      const saved = await this.prisma.mlModelState.findUnique({
        where: {
          organizationId_algorithm: { organizationId, algorithm: 'WORKSPACE_BUNDLE' },
        },
      });
      const bundle = saved?.weightsJson as unknown as OrgModelBundle | null;
      if (bundle?.logisticModel && bundle?.forestModel && bundle?.tfidfModel) {
        this.orgModelCache.set(organizationId, bundle);
        this.logisticModel = bundle.logisticModel;
        this.forestModel = bundle.forestModel;
        this.tfidfModel = bundle.tfidfModel;
        this.lastTrainedAt = bundle.lastTrainedAt;
        this.lastMetrics = bundle.lastMetrics;
        return bundle;
      }
    } catch {
      // Fall through to training
    }

    await this.trainModels(organizationId);
    return this.orgModelCache.get(organizationId)!;
  }

  private getLeadAuditMeta(lead: any): Record<string, any> {
    if (lead?.customData && typeof lead.customData === 'object' && !Array.isArray(lead.customData)) {
      return lead.customData as Record<string, any>;
    }
    return {};
  }

  private async ensureLeadsAudited(organizationId: string, leads: any[]): Promise<void> {
    if (!this.websiteAuditService || leads.length === 0) return;
    const staleCutoff = Date.now() - 24 * 60 * 60 * 1000;
    const targets = leads
      .filter((l) => {
        const meta = this.getLeadAuditMeta(l);
        const lastAudited = meta.lastAuditedAt ? new Date(meta.lastAuditedAt).getTime() : 0;
        return !lastAudited || lastAudited < staleCutoff;
      })
      .slice(0, 10);

    if (targets.length === 0) return;

    await Promise.all(
      targets.map(async (lead) => {
        try {
          const audit = await this.websiteAuditService!.auditWebsite(lead.website);
          const nowIso = new Date().toISOString();
          const prevMeta = this.getLeadAuditMeta(lead);
          const nextCustomData = {
            ...prevMeta,
            websiteHealthScore: audit.websiteHealthScore,
            scoreBreakdown: audit.breakdown,
            auditReview: audit.reviewSummary,
            lastAuditedAt: nowIso,
          };
          lead.customData = nextCustomData;
          lead.websiteAudits = [
            {
              performanceScore: audit.performanceScore,
              seoScore: audit.seoScore,
              mobileFriendly: audit.mobileFriendly,
              hasHttps: audit.hasHttps,
              summary: audit.reviewSummary,
            },
          ];

          await this.prisma.withWorkspace(organizationId, async (tx) => {
            await tx.lead.updateMany({
              where: { id: lead.id, organizationId },
              data: {
                customData: nextCustomData as any,
              },
            });
            await tx.websiteAudit.create({
              data: {
                organizationId,
                leadId: lead.id,
                url: lead.website || 'N/A',
                status: audit.reachable ? 'COMPLETED' : 'FAILED',
                performanceScore: audit.performanceScore,
                seoScore: audit.seoScore,
                mobileFriendly: audit.mobileFriendly,
                summary: audit.reviewSummary,
                evidence: {
                  hasHttps: audit.hasHttps,
                  websiteHealthScore: audit.websiteHealthScore,
                  outreachOpportunityScore: audit.outreachOpportunityScore,
                  loadTimeMs: audit.loadTimeMs,
                  breakdown: audit.breakdown,
                } as any,
              },
            });
          });
        } catch {
          // Keep pipeline resilient if individual audit update fails
        }
      }),
    );
  }

  private extractFeatures(lead: any): number[] {
    const audit = lead.websiteAudits?.[0];
    const meta = this.getLeadAuditMeta(lead);
    const health = typeof meta.websiteHealthScore === 'number' ? meta.websiteHealthScore : null;
    const perf = audit?.performanceScore ?? health ?? 35;
    const seo = audit?.seoScore ?? health ?? 35;
    const hasHttps =
      audit?.evidence?.hasHttps ?? Boolean(lead.website?.startsWith('https://'));
    return [
      lead.website ? 1 : 0,
      hasHttps ? 1 : 0,
      audit?.hasMobileViewport || audit?.mobileFriendly ? 1 : 0,
      perf / 100,
      seo / 100,
      (lead.emailStatus ?? lead.emailValidationStatus) === 'VALID' || Boolean(lead.businessEmail)
        ? 1
        : 0,
      lead.businessPhone || lead.phone ? 1 : 0,
    ];
  }

  private getSyntheticBaselineDataset() {
    const rows = [
      { x: [0, 0, 0, 0.0, 0.0, 1, 1], y: 1, text: 'no website valid email phone high opportunity' },
      { x: [1, 0, 0, 0.3, 0.2, 1, 1], y: 1, text: 'outdated http website slow mobile broken' },
      { x: [1, 1, 0, 0.4, 0.3, 1, 0], y: 1, text: 'missing mobile viewport seo optimization needed' },
      { x: [1, 1, 1, 0.9, 0.9, 0, 0], y: 0, text: 'modern fast website no valid email' },
      { x: [1, 1, 1, 0.85, 0.8, 1, 1], y: 0, text: 'functional responsive ssl website' },
      { x: [0, 0, 0, 0.0, 0.0, 0, 1], y: 0, text: 'no website no email unreachable' },
      { x: [1, 0, 1, 0.5, 0.4, 1, 1], y: 1, text: 'no ssl certificate slow response' },
      { x: [1, 1, 1, 0.95, 0.92, 1, 0], y: 0, text: 'fast modern website already optimized' },
    ];
    return rows;
  }

  async trainModels(organizationId: string) {
    const leads = await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.lead.findMany({
        where: { organizationId, deletedAt: null, isArchived: false },
        include: { websiteAudits: { orderBy: { createdAt: 'desc' }, take: 1 } },
        take: 500,
      }),
    );

    await this.ensureLeadsAudited(organizationId, leads);

    const baseline = this.getSyntheticBaselineDataset();
    const X: number[][] = [];
    const y: number[] = [];
    const texts: string[] = [];
    const textLabels: string[] = [];

    for (const lead of leads) {
      const features = this.extractFeatures(lead);
      X.push(features);
      const hasEmail = features[5] === 1;
      const hasPhone = features[6] === 1;
      const positive =
        ['REPLIED', 'QUALIFIED', 'CONVERTED'].includes(lead.status) ||
        !lead.website ||
        (hasEmail && hasPhone)
          ? 1
          : 0;
      y.push(positive);
      texts.push(`${lead.businessName ?? ''} ${lead.websiteAudits?.[0]?.summary ?? 'local business'}`);
      textLabels.push(positive === 1 ? 'HIGH_OPPORTUNITY' : 'LOW_OPPORTUNITY');
    }

    const hasPos = y.some((v) => v === 1);
    const hasNeg = y.some((v) => v === 0);
    if (X.length < 12 || !hasPos || !hasNeg) {
      for (const row of baseline) {
        X.push(row.x);
        y.push(row.y);
        texts.push(row.text);
        textLabels.push(row.y === 1 ? 'HIGH_OPPORTUNITY' : 'LOW_OPPORTUNITY');
      }
    }

    this.logisticModel = trainLogisticRegression(X, y, FEATURE_NAMES);
    this.forestModel = trainRandomForest(X, y, FEATURE_NAMES);
    this.tfidfModel = trainTfidfClassifier(texts, textLabels);

    const lrPreds = X.map((row) => predictLogisticRegression(this.logisticModel!, row).predictedLabel);
    const rfPreds = X.map((row) => predictRandomForest(this.forestModel!, row).predictedLabel);
    const tfidfPreds = texts.map((txt) =>
      predictTfidfClassifier(this.tfidfModel!, txt).predictedClass === 'HIGH_OPPORTUNITY' ? 1 : 0,
    );
    const kmeansRes = runKMeans(X, Math.min(4, X.length));

    const lrEval = evaluateBinaryClassifier(y, lrPreds);
    this.lastTrainedAt = new Date().toISOString();
    this.lastMetrics = {
      datasetSize: X.length,
      logisticRegression: lrEval,
      randomForest: {
        ...evaluateBinaryClassifier(y, rfPreds),
        featureImportances: this.forestModel.featureImportances,
      },
      tfidf: evaluateBinaryClassifier(y, tfidfPreds),
      kmeans: {
        k: kmeansRes.k,
        silhouetteScore: kmeansRes.silhouetteScore,
      },
    };

    const bundle: OrgModelBundle = {
      logisticModel: this.logisticModel,
      forestModel: this.forestModel,
      tfidfModel: this.tfidfModel,
      lastTrainedAt: this.lastTrainedAt,
      lastMetrics: this.lastMetrics,
    };
    this.orgModelCache.set(organizationId, bundle);

    try {
      await this.prisma.mlModelState.upsert({
        where: {
          organizationId_algorithm: { organizationId, algorithm: 'WORKSPACE_BUNDLE' },
        },
        update: {
          weightsJson: bundle as any,
          accuracy: lrEval.accuracy,
        },
        create: {
          organizationId,
          algorithm: 'WORKSPACE_BUNDLE',
          weightsJson: bundle as any,
          accuracy: lrEval.accuracy,
        },
      });
    } catch (err: any) {
      this.logger.warn(`Could not persist MlModelState: ${err?.message || 'unknown'}`);
    }

    return {
      trainedAt: this.lastTrainedAt,
      metrics: this.lastMetrics,
    };
  }

  getModelsStatus() {
    return {
      trained: Boolean(this.logisticModel && this.forestModel),
      lastTrainedAt: this.lastTrainedAt,
      metrics: this.lastMetrics,
      availableAlgorithms: [
        'LOGISTIC_REGRESSION',
        'RANDOM_FOREST',
        'KMEANS',
        'TFIDF_CLASSIFIER',
        'ROUND_ROBIN',
        'WEIGHTED_ROUND_ROBIN',
        'LEAST_LOADED',
      ],
    };
  }

  private calibrateLeadProbability(rawModelProb: number, features: number[]): number {
    const [hasWebsite, hasSsl, mobileFriendly, perfNorm, seoNorm, hasValidEmail, hasPhone] = features;
    const signalScore =
      0.28 +
      (hasWebsite ? 0.14 : 0.08) +
      (hasSsl ? 0.1 : 0) +
      (mobileFriendly ? 0.06 : 0) +
      (hasValidEmail ? 0.16 : 0.04) +
      (hasPhone ? 0.1 : 0) +
      perfNorm * 0.08 +
      seoNorm * 0.08;
    const blended = rawModelProb * 0.35 + signalScore * 0.65;
    return Number(Math.max(0.35, Math.min(0.95, blended)).toFixed(4));
  }

  async autoRetrainAndPredict(organizationId: string) {
    await this.trainModels(organizationId);
    return this.getWorkspaceMlOverview(organizationId);
  }

  async getWorkspaceMlOverview(organizationId: string) {
    const bundle = await this.ensureOrgModels(organizationId);

    const [leads, memberships] = await this.prisma.withWorkspace(organizationId, async (tx) => {
      const leadRows = await tx.lead.findMany({
        where: { organizationId, deletedAt: null, isArchived: false },
        include: { websiteAudits: { orderBy: { createdAt: 'desc' }, take: 1 } },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });
      const memberRows = await tx.membership.findMany({
        where: { organizationId },
        include: { user: { select: { id: true, name: true, email: true, isActive: true } } },
        orderBy: { createdAt: 'asc' },
      });
      return [leadRows, memberRows] as const;
    });

    await this.ensureLeadsAudited(organizationId, leads);

    const activeReps: AssigneeCandidate[] = memberships
      .filter((m) => m.user?.isActive)
      .map((m, idx) => ({
        id: m.user.id,
        name: m.user.name || m.user.email,
        weight: m.role === 'OWNER' || m.role === 'ADMIN' ? 3 : m.role === 'MEMBER' ? 2 : 1,
        activeLeads: idx,
        isActive: true,
      }));

    const roundRobinResult = runRoundRobinSequence(
      leads.map((l) => l.id),
      activeReps,
      'WEIGHTED_ROUND_ROBIN',
    );
    const assignmentByLead = new Map(
      roundRobinResult.assignments.map((a) => [a.itemId, a]),
    );

    const featureRows = leads.map((l) => this.extractFeatures(l));
    const kmeansRes =
      featureRows.length > 0
        ? runKMeans(featureRows, Math.min(4, featureRows.length))
        : { k: 0, silhouetteScore: 0, assignments: [] as number[] };

    const clusterCounts = new Map<number, number>();
    for (const c of kmeansRes.assignments) {
      clusterCounts.set(c, (clusterCounts.get(c) ?? 0) + 1);
    }
    const clusterLabels = [
      'Outdated & Unoptimized',
      'Social-Only / No Site',
      'Strong Digital Presence',
      'Broken / Missing SSL',
    ];
    const clusters = Array.from({ length: Math.max(kmeansRes.k, 1) }, (_, idx) => {
      const count = clusterCounts.get(idx) ?? 0;
      return {
        clusterId: idx,
        label: `Cluster ${idx}: ${clusterLabels[idx] ?? `Segment ${idx}`}`,
        count,
        pct: leads.length > 0 ? Math.round((count / leads.length) * 100) : 0,
      };
    });

    const predictions = await Promise.all(
      leads.map(async (lead, idx) => {
        const features = featureRows[idx];
        const lr = predictLogisticRegression(bundle.logisticModel, features);
        const rf = predictRandomForest(bundle.forestModel, features);
        const assignment = assignmentByLead.get(lead.id);
        const rawAvg = (lr.probability + rf.probability) / 2;
        const probability = this.calibrateLeadProbability(rawAvg, features);
        const predictionScore = Math.round(probability * 100);

        const meta = this.getLeadAuditMeta(lead);
        if (meta.predictionScore !== predictionScore) {
          const nextCustom = { ...meta, predictionScore };
          await this.prisma
            .withWorkspace(organizationId, (tx) =>
              tx.lead.updateMany({
                where: { id: lead.id, organizationId },
                data: { customData: nextCustom as any },
              }),
            )
            .catch(() => null);
        }

        return {
          leadId: lead.id,
          businessName: lead.businessName,
          probability,
          predictionScore,
          websiteHealthScore: meta.websiteHealthScore ?? null,
          scoreBreakdown: meta.scoreBreakdown ?? null,
          auditReview: meta.auditReview ?? null,
          topSignals: lr.topSignals,
          assignedToId: assignment?.assignedToId ?? null,
          assignedToName: assignment?.assignedToName ?? null,
          cluster: kmeansRes.assignments[idx] ?? 0,
        };
      }),
    );

    return {
      trainedAt: bundle.lastTrainedAt,
      metrics: bundle.lastMetrics,
      totalLeads: leads.length,
      activeReps,
      assignments: roundRobinResult.assignments,
      clusters,
      predictions,
    };
  }

  async predictLead(organizationId: string, leadId: string) {
    const lead = await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.lead.findFirst({
        where: { id: leadId, organizationId, deletedAt: null },
        include: { websiteAudits: { orderBy: { createdAt: 'desc' }, take: 1 } },
      }),
    );
    if (!lead) throw new NotFoundException(`Lead "${leadId}" not found`);

    const bundle = await this.ensureOrgModels(organizationId);

    const features = this.extractFeatures(lead);
    const lr = predictLogisticRegression(bundle.logisticModel, features);
    const rf = predictRandomForest(bundle.forestModel, features);

    return {
      leadId: lead.id,
      businessName: lead.businessName,
      logisticRegression: lr,
      randomForest: rf,
      combinedProbability: Number(((lr.probability + rf.probability) / 2).toFixed(4)),
    };
  }

  async clusterLeads(organizationId: string, k = 3) {
    const leads = await this.prisma.withWorkspace(organizationId, (tx) =>
      tx.lead.findMany({
        where: { organizationId, deletedAt: null, isArchived: false },
        include: { websiteAudits: { orderBy: { createdAt: 'desc' }, take: 1 } },
        take: 300,
      }),
    );
    const X = leads.map((l) => this.extractFeatures(l));
    const result = runKMeans(X, k);
    return {
      totalLeads: leads.length,
      k: result.k,
      silhouetteScore: result.silhouetteScore,
      assignments: leads.map((l, idx) => ({
        leadId: l.id,
        businessName: l.businessName,
        cluster: result.assignments[idx] ?? 0,
      })),
    };
  }

  assignRoundRobin(
    itemIds: string[],
    candidates: AssigneeCandidate[],
    mode: 'ROUND_ROBIN' | 'WEIGHTED_ROUND_ROBIN' | 'LEAST_LOADED' = 'WEIGHTED_ROUND_ROBIN',
    startCursor = 0,
  ) {
    return runRoundRobinSequence(itemIds, candidates, mode, startCursor);
  }

  runPlayground(payload: {
    algorithm: string;
    features?: number[];
    text?: string;
    itemIds?: string[];
    candidates?: AssigneeCandidate[];
  }) {
    if (payload.algorithm === 'ROUND_ROBIN' || payload.algorithm === 'WEIGHTED_ROUND_ROBIN' || payload.algorithm === 'LEAST_LOADED') {
      return runRoundRobinSequence(
        payload.itemIds ?? ['lead-1', 'lead-2', 'lead-3', 'lead-4'],
        payload.candidates ?? [
          { id: 'u1', name: 'Rep A', weight: 2, activeLeads: 3, isActive: true },
          { id: 'u2', name: 'Rep B', weight: 1, activeLeads: 1, isActive: true },
        ],
        payload.algorithm,
      );
    }

    const baseline = this.getSyntheticBaselineDataset();
    const X = baseline.map((r) => r.x);
    const y = baseline.map((r) => r.y);
    const row = payload.features ?? [1, 0, 0, 0.35, 0.3, 1, 1];

    if (payload.algorithm === 'RANDOM_FOREST') {
      const rf = this.forestModel ?? trainRandomForest(X, y, FEATURE_NAMES);
      return predictRandomForest(rf, row);
    }

    if (payload.algorithm === 'TFIDF_CLASSIFIER') {
      const tfidf =
        this.tfidfModel ??
        trainTfidfClassifier(
          baseline.map((r) => r.text),
          baseline.map((r) => (r.y === 1 ? 'HIGH_OPPORTUNITY' : 'LOW_OPPORTUNITY')),
        );
      return predictTfidfClassifier(tfidf, payload.text ?? 'outdated http website without mobile viewport');
    }

    const lr = this.logisticModel ?? trainLogisticRegression(X, y, FEATURE_NAMES);
    return predictLogisticRegression(lr, row);
  }
}
