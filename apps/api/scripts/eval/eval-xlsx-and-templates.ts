import path from 'path';
import fs from 'fs/promises';
import ExcelJS from 'exceljs';
import {
  EmailValidationStatus,
  Lead,
  LeadStatus,
  VerificationStatus,
} from '@prisma/client';
import {
  ExportTemplateSpec,
  generateLeadsXlsx,
} from '../../src/modules/leads/services/xlsx-export.service';

export interface XlsxEvalReport {
  durationMs: number;
  rowCount: number;
  under30Seconds: boolean;
  formulaInjectionNeutralized: boolean;
  templatesPassed: number;
  templatesTotal: number;
  passed: boolean;
}

function createSyntheticLead(index: number): Lead {
  const formulaPayloads = [
    '=CMD|"/C calc"!A0',
    '+SUM(1,2)',
    '-2+3',
    '@SUM(A1:A2)',
  ];
  const businessName =
    index < formulaPayloads.length
      ? formulaPayloads[index]
      : `Dhaka Business ${index + 1}`;
  const email = index % 5 === 0 ? null : `contact${index}@example.com`;
  const website = index % 3 === 0 ? null : `https://biz${index}.example.com`;

  return {
    id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    organizationId: '11111111-1111-4111-8111-111111111111',
    scrapeJobId: null,
    createdById: null,
    businessName,
    normalizedBusinessName: businessName.toLowerCase(),
    firstName: null,
    lastName: null,
    website,
    normalizedDomain: index % 3 === 0 ? null : `biz${index}.example.com`,
    facebookUrl: `https://facebook.com/biz${index}`,
    socialLinks: { facebook: `https://facebook.com/biz${index}` },
    businessCategory: 'Restaurant',
    location: 'Dhaka',
    address: `Road ${index % 50}, Dhanmondi`,
    country: 'Bangladesh',
    state: null,
    city: 'Dhaka',
    postalCode: null,
    businessPhone: `+8801711${String(index).padStart(6, '0')}`,
    businessEmail: email,
    normalizedEmail: email,
    emailStatus: index % 5 === 0 ? null : EmailValidationStatus.VALID,
    emailReasonCode: index % 5 === 0 ? null : 'SYNTAX_AND_MX_PASSED',
    emailSuggestion: null,
    emailSource: null,
    emailCheckedAt: index % 5 === 0 ? null : new Date('2026-12-01T00:00:00Z'),
    fieldSources: { businessName: { source: 'google_places', confidence: 0.98 } },
    tagLabels: [],
    problem: null,
    aiSummary: null,
    rating: null,
    sourceName: 'google_places',
    sourceUrl: null,
    sourceReference: null,
    status: LeadStatus.NEW,
    verificationStatus:
      index % 5 === 0 ? VerificationStatus.UNKNOWN : VerificationStatus.VALID,
    isArchived: false,
    deletedAt: null,
    customData: null,
    websiteHealthScore: null,
    predictionScore: null,
    scoreBreakdown: null,
    auditReview: null,
    lastAuditedAt: null,
    lastAnalyzedAt: null,
    createdAt: new Date('2026-12-01T00:00:00Z'),
    updatedAt: new Date('2026-12-01T00:00:00Z'),
  };
}

const SAMPLE_TEMPLATES: Array<{
  name: string;
  spec: ExportTemplateSpec;
  expectedUnsupported: string[];
}> = [
  {
    name: 'Local Outreach Template',
    spec: {
      headers: ['Company', 'Phone', 'Address', 'Facebook', 'Owner Favorite Dish'],
      columnMapping: {
        Company: 'businessName',
        Phone: 'phone',
        Address: 'address',
        Facebook: 'facebookUrl',
        'Owner Favorite Dish': null,
      },
    },
    expectedUnsupported: ['Owner Favorite Dish'],
  },
  {
    name: 'Agency Web Audit Template',
    spec: {
      headers: ['Business Name', 'Website', 'Email', 'Email Status', 'Revenue Estimate'],
      columnMapping: {
        'Business Name': 'businessName',
        Website: 'websiteUrl',
        Email: 'email',
        'Email Status': 'emailStatus',
        'Revenue Estimate': null,
      },
    },
    expectedUnsupported: ['Revenue Estimate'],
  },
  {
    name: 'Clean CRM Import Template',
    spec: {
      headers: ['Name', 'Category', 'City', 'Country', 'Lead Status'],
      columnMapping: {
        Name: 'businessName',
        Category: 'category',
        City: 'city',
        Country: 'country',
        'Lead Status': 'status',
      },
    },
    expectedUnsupported: [],
  },
];

export async function runXlsxAndTemplateEval(): Promise<XlsxEvalReport> {
  const tmpDir = path.resolve(process.cwd(), 'tmp', 'eval-xlsx');
  await fs.mkdir(tmpDir, { recursive: true });

  // 1. 10,000-row benchmark + formula-injection check
  const leads10k = Array.from({ length: 10000 }, (_, i) => createSyntheticLead(i));
  const start = performance.now();
  const bench = await generateLeadsXlsx({
    exportDir: tmpDir,
    exportId: 'bench-10k',
    leads: leads10k,
    template: SAMPLE_TEMPLATES[0].spec,
  });
  const durationMs = Math.round(performance.now() - start);

  // Read back workbook to verify integrity and formula neutralization
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(bench.filePath);
  const leadsSheet = wb.getWorksheet('Leads');
  if (!leadsSheet) throw new Error('Leads worksheet missing in 10k export');

  let formulaInjectionNeutralized = true;
  for (let rowNum = 2; rowNum <= 5; rowNum += 1) {
    const cellVal = String(leadsSheet.getRow(rowNum).getCell(1).value ?? '');
    if (!cellVal.startsWith("'")) {
      formulaInjectionNeutralized = false;
    }
  }

  // 2. Verify all 3 sample templates
  let templatesPassed = 0;
  const sampleLeads = leads10k.slice(10, 20);

  for (let i = 0; i < SAMPLE_TEMPLATES.length; i += 1) {
    const t = SAMPLE_TEMPLATES[i];
    const out = await generateLeadsXlsx({
      exportDir: tmpDir,
      exportId: `tpl-${i}`,
      leads: sampleLeads,
      template: t.spec,
    });

    const tWb = new ExcelJS.Workbook();
    await tWb.xlsx.readFile(out.filePath);
    const sheet = tWb.getWorksheet('Leads');
    const headerRow = (sheet?.getRow(1).values as unknown[]).slice(1).map(String);

    const headersPreserved = t.spec.headers.every((h, idx) => headerRow[idx] === h);
    const unsupportedMatch =
      JSON.stringify(out.unsupportedColumns) === JSON.stringify(t.expectedUnsupported);

    // Confirm unsupported column cells are strictly blank
    let unsupportedBlank = true;
    for (const uCol of t.expectedUnsupported) {
      const colIndex = headerRow.indexOf(uCol) + 1;
      for (let r = 2; r <= sampleLeads.length + 1; r += 1) {
        const val = String(sheet?.getRow(r).getCell(colIndex).value ?? '');
        if (val !== '') unsupportedBlank = false;
      }
    }

    if (headersPreserved && unsupportedMatch && unsupportedBlank) {
      templatesPassed += 1;
    }
  }

  const under30Seconds = durationMs < 30000;
  const passed =
    bench.rowCount === 10000 &&
    under30Seconds &&
    formulaInjectionNeutralized &&
    templatesPassed === SAMPLE_TEMPLATES.length;

  return {
    durationMs,
    rowCount: bench.rowCount,
    under30Seconds,
    formulaInjectionNeutralized,
    templatesPassed,
    templatesTotal: SAMPLE_TEMPLATES.length,
    passed,
  };
}
