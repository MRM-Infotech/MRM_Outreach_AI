import { http, HttpResponse } from 'msw';
import {
  DEFAULT_ROLE_PERMISSIONS,
  type CampaignRecord,
  type DraftSettings,
  type WorkspaceRole,
} from '@/contracts';
import {
  MOCK_AGENT_RUNS,
  MOCK_API_KEYS,
  MOCK_AUDIT_LOGS,
  MOCK_CAMPAIGNS,
  MOCK_DELIVERY_EVENTS,
  MOCK_DRAFT_SETTINGS,
  MOCK_DRAFTS,
  MOCK_EXPORTS,
  MOCK_IMPORTS,
  MOCK_JOBS,
  MOCK_LEADS,
  MOCK_MEMBERS,
  MOCK_ORGANIZATION,
  MOCK_SEARCH_RUNS,
  MOCK_SENDING_DOMAINS,
  MOCK_SUPPRESSIONS,
  MOCK_TEMPLATES,
  MOCK_USAGE,
} from './fixtures';

const API = '*/api';

// Stateful in-memory mock store (dev/test only — never bundled in production)
const MOCK_ROLE_KEY = 'mrm_dev_mock_role';

function readPersistedMockRole(): WorkspaceRole {
  if (typeof window !== 'undefined') {
    try {
      const saved = window.sessionStorage.getItem(MOCK_ROLE_KEY);
      if (saved === 'ADMIN' || saved === 'MANAGER' || saved === 'VIEWER') return saved;
    } catch {
      // Ignore restricted storage
    }
  }
  return 'ADMIN';
}

function writePersistedMockRole(role: WorkspaceRole): void {
  if (typeof window !== 'undefined') {
    try {
      window.sessionStorage.setItem(MOCK_ROLE_KEY, role);
    } catch {
      // Ignore restricted storage
    }
  }
}

let currentRole: WorkspaceRole = readPersistedMockRole();
let isSignedIn = true;
let leadsStore = [...MOCK_LEADS];
let membersStore = [...MOCK_MEMBERS];
let templatesStore = [...MOCK_TEMPLATES];
let exportsStore = [...MOCK_EXPORTS];
let importsStore = [...MOCK_IMPORTS];
let searchRunsStore = [...MOCK_SEARCH_RUNS];
let draftsStore = [...MOCK_DRAFTS];
let draftSettingsStore = { ...MOCK_DRAFT_SETTINGS };
let campaignsStore = [...MOCK_CAMPAIGNS];
let domainsStore = [...MOCK_SENDING_DOMAINS];
let suppressionsStore = [...MOCK_SUPPRESSIONS];
let agentRunsStore = [...MOCK_AGENT_RUNS];
let apiKeysStore = [...MOCK_API_KEYS];
let workspaceSettingsStore = {
  name: MOCK_ORGANIZATION.name,
  timezone: 'Asia/Dhaka',
  dailySendCap: 50,
  llmMonthlyCapUsd: 25,
};

export function setMockRole(role: WorkspaceRole): void {
  currentRole = role;
  writePersistedMockRole(role);
  isSignedIn = true;
}

export function resetMockStore(): void {
  currentRole = 'ADMIN';
  writePersistedMockRole('ADMIN');
  isSignedIn = true;
  leadsStore = [...MOCK_LEADS];
  membersStore = [...MOCK_MEMBERS];
  templatesStore = [...MOCK_TEMPLATES];
  exportsStore = [...MOCK_EXPORTS];
  importsStore = [...MOCK_IMPORTS];
  searchRunsStore = [...MOCK_SEARCH_RUNS];
  draftsStore = [...MOCK_DRAFTS];
  draftSettingsStore = { ...MOCK_DRAFT_SETTINGS };
  campaignsStore = [...MOCK_CAMPAIGNS];
  domainsStore = [...MOCK_SENDING_DOMAINS];
  suppressionsStore = [...MOCK_SUPPRESSIONS];
  agentRunsStore = [...MOCK_AGENT_RUNS];
  apiKeysStore = [...MOCK_API_KEYS];
}

function maskEmail(email: string | null): string | null {
  if (!email) return null;
  const [local, domain] = email.split('@');
  if (!domain) return '***';
  return `${local.slice(0, 1)}***@${domain}`;
}

function requireRole(allowed: WorkspaceRole[]) {
  if (!isSignedIn) {
    return HttpResponse.json({ error: 'Authentication required' }, { status: 401 });
  }
  if (!allowed.includes(currentRole)) {
    return HttpResponse.json({ error: 'Forbidden for your workspace role' }, { status: 403 });
  }
  return null;
}

function activeMember() {
  return membersStore.find((m) => m.role === currentRole) ?? membersStore[0];
}

export const handlers = [
  // Health & CSRF
  http.get(`${API}/health`, () =>
    HttpResponse.json({ status: 'ok', timestamp: new Date().toISOString() }),
  ),
  http.get(`${API}/auth/csrf`, () =>
    HttpResponse.json({ csrfToken: 'mock-csrf-token-dev-only' }),
  ),

  // Auth
  http.get(`${API}/auth/me`, () => {
    if (!isSignedIn) {
      return HttpResponse.json({ error: 'Authentication required' }, { status: 401 });
    }
    const member = activeMember();
    return HttpResponse.json({
      id: member.userId ?? member.id,
      name: member.name,
      email: member.email,
      workspaceRole: currentRole,
      permissions: [...DEFAULT_ROLE_PERMISSIONS[currentRole]],
      organization: MOCK_ORGANIZATION,
      memberships: [
        {
          id: member.id,
          role: currentRole === 'MANAGER' ? 'MEMBER' : currentRole,
          organizationId: MOCK_ORGANIZATION.id,
          organizationName: MOCK_ORGANIZATION.name,
        },
      ],
    });
  }),

  http.post(`${API}/auth/login`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as { email?: string; password?: string };
    const email = (body.email ?? '').toLowerCase();
    if (email.includes('viewer')) setMockRole('VIEWER');
    else if (email.includes('manager')) setMockRole('MANAGER');
    else setMockRole('ADMIN');
    isSignedIn = true;
    const member = activeMember();
    return HttpResponse.json({
      user: { id: member.userId ?? member.id, name: member.name, email: member.email },
      organization: MOCK_ORGANIZATION,
      workspaceRole: currentRole,
      permissions: [...DEFAULT_ROLE_PERMISSIONS[currentRole]],
    });
  }),

  http.post(`${API}/auth/register`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
      email?: string;
      organizationName?: string;
    };
    currentRole = 'ADMIN';
    isSignedIn = true;
    return HttpResponse.json(
      {
        user: { id: 'usr-new-01', name: body.name || 'New Admin', email: body.email || 'new@mrm.example' },
        organization: {
          ...MOCK_ORGANIZATION,
          name: body.organizationName || MOCK_ORGANIZATION.name,
        },
        workspaceRole: 'ADMIN',
        permissions: [...DEFAULT_ROLE_PERMISSIONS.ADMIN],
      },
      { status: 201 },
    );
  }),

  http.post(`${API}/auth/refresh`, () => {
    if (!isSignedIn) {
      return HttpResponse.json({ error: 'Refresh expired' }, { status: 401 });
    }
    return HttpResponse.json({ ok: true });
  }),

  http.post(`${API}/auth/logout`, () => {
    isSignedIn = false;
    return HttpResponse.json({ message: 'Signed out' });
  }),

  http.post(`${API}/auth/forgot-password`, () =>
    HttpResponse.json({ message: 'If an account exists for that email, a reset link has been sent.' }),
  ),

  http.post(`${API}/auth/reset-password`, () =>
    HttpResponse.json({ message: 'Password updated. You can now sign in.' }),
  ),

  http.post(`${API}/auth/verify-email`, () => HttpResponse.json({ verified: true })),

  // Users & Profile
  http.patch(`${API}/users/me`, async ({ request }) => {
    const guard = requireRole(['ADMIN', 'MANAGER', 'VIEWER']);
    if (guard) return guard;
    const body = (await request.json().catch(() => ({}))) as { name?: string };
    const member = activeMember();
    if (body.name) member.name = body.name;
    return HttpResponse.json({ id: member.id, name: member.name, email: member.email });
  }),

  http.post(`${API}/users/me/change-password`, () => {
    const guard = requireRole(['ADMIN', 'MANAGER', 'VIEWER']);
    if (guard) return guard;
    return HttpResponse.json({ message: 'Password updated successfully.' });
  }),

  http.get(`${API}/users`, () => {
    const guard = requireRole(['ADMIN']);
    if (guard) return guard;
    return HttpResponse.json({ users: membersStore });
  }),

  http.post(`${API}/users/invite`, async ({ request }) => {
    const guard = requireRole(['ADMIN']);
    if (guard) return guard;
    const body = (await request.json().catch(() => ({}))) as { email?: string; role?: WorkspaceRole };
    const created = {
      id: `mem-inv-${Date.now()}`,
      name: body.email?.split('@')[0] || 'Invited User',
      email: body.email || 'invited@mrm-demo.example',
      role: body.role || 'MANAGER',
      isActive: true,
      status: 'INVITED' as const,
      createdAt: new Date().toISOString(),
    };
    membersStore = [created, ...membersStore];
    return HttpResponse.json(created, { status: 201 });
  }),

  http.patch(`${API}/users/:id/role`, async ({ params, request }) => {
    const guard = requireRole(['ADMIN']);
    if (guard) return guard;
    const body = (await request.json().catch(() => ({}))) as { role?: WorkspaceRole };
    membersStore = membersStore.map((m) =>
      m.id === params.id ? { ...m, role: body.role ?? m.role } : m,
    );
    return HttpResponse.json({ ok: true });
  }),

  http.patch(`${API}/users/:id/deactivate`, ({ params }) => {
    const guard = requireRole(['ADMIN']);
    if (guard) return guard;
    membersStore = membersStore.map((m) =>
      m.id === params.id ? { ...m, isActive: false, status: 'DEACTIVATED' as const } : m,
    );
    return HttpResponse.json({ ok: true });
  }),

  // Leads
  http.get(`${API}/leads`, ({ request }) => {
    const guard = requireRole(['ADMIN', 'MANAGER', 'VIEWER']);
    if (guard) return guard;
    const url = new URL(request.url);
    const search = (url.searchParams.get('search') ?? '').toLowerCase();
    const status = url.searchParams.get('status') ?? '';
    const emailStatus = url.searchParams.get('emailStatus') ?? '';
    const websiteClass = url.searchParams.get('websiteClass') ?? '';
    const source = url.searchParams.get('source') ?? '';
    const sortBy = url.searchParams.get('sortBy') ?? 'createdAt';
    const sortDir = url.searchParams.get('sortDir') === 'asc' ? 1 : -1;
    const page = Math.max(1, Number(url.searchParams.get('page') ?? '1'));
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') ?? '20')));

    let filtered = leadsStore.filter((l) => {
      if (status && l.status !== status) return false;
      if (emailStatus && l.emailStatus !== emailStatus) return false;
      if (websiteClass && l.websiteClass !== websiteClass) return false;
      if (source && l.sourceType !== source) return false;
      if (search) {
        const hay = [l.businessName, l.businessEmail, l.city, l.businessCategory]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    filtered = [...filtered].sort((a, b) => {
      const av = String((a as Record<string, unknown>)[sortBy] ?? '');
      const bv = String((b as Record<string, unknown>)[sortBy] ?? '');
      return av.localeCompare(bv) * sortDir;
    });

    const total = filtered.length;
    const start = (page - 1) * limit;
    const pageData = filtered.slice(start, start + limit).map((l) =>
      currentRole === 'VIEWER'
        ? { ...l, businessEmail: maskEmail(l.businessEmail), email: maskEmail(l.businessEmail) }
        : l,
    );

    return HttpResponse.json({
      data: pageData,
      meta: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  }),

  http.get(`${API}/leads/:id`, ({ params }) => {
    const guard = requireRole(['ADMIN', 'MANAGER', 'VIEWER']);
    if (guard) return guard;
    const lead = leadsStore.find((l) => l.id === params.id);
    if (!lead) return HttpResponse.json({ error: 'Lead not found' }, { status: 404 });
    const safeLead =
      currentRole === 'VIEWER'
        ? { ...lead, businessEmail: maskEmail(lead.businessEmail), email: maskEmail(lead.businessEmail) }
        : lead;
    return HttpResponse.json(safeLead);
  }),

  http.patch(`${API}/leads/:id`, async ({ params, request }) => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    const patch = (await request.json().catch(() => ({}))) as Partial<(typeof leadsStore)[0]>;
    leadsStore = leadsStore.map((l) => (l.id === params.id ? { ...l, ...patch } : l));
    const updated = leadsStore.find((l) => l.id === params.id);
    return HttpResponse.json(updated ?? { error: 'Not found' }, { status: updated ? 200 : 404 });
  }),

  http.post(`${API}/leads/bulk/status`, async ({ request }) => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    const body = (await request.json().catch(() => ({}))) as { ids?: string[]; status?: string };
    const idSet = new Set(body.ids ?? []);
    leadsStore = leadsStore.map((l) => (idSet.has(l.id) ? { ...l, status: body.status ?? l.status } : l));
    return HttpResponse.json({ count: idSet.size });
  }),

  http.post(`${API}/leads/bulk/delete`, async ({ request }) => {
    const guard = requireRole(['ADMIN']);
    if (guard) return guard;
    const body = (await request.json().catch(() => ({}))) as { ids?: string[] };
    const idSet = new Set(body.ids ?? []);
    leadsStore = leadsStore.filter((l) => !idSet.has(l.id));
    return HttpResponse.json({ count: idSet.size });
  }),

  http.post(`${API}/leads/validate-emails`, async ({ request }) => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    const body = (await request.json().catch(() => ({}))) as { leadIds?: string[] };
    const count = (body.leadIds ?? []).length;
    return HttpResponse.json({ checked: count, valid: Math.max(0, count - 1), risky: count > 0 ? 1 : 0 });
  }),

  // Imports
  http.get(`${API}/imports`, () => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    return HttpResponse.json({ imports: importsStore });
  }),

  http.post(`${API}/leads/import/preview`, () => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    return HttpResponse.json({
      headers: ['Business Name', 'Email', 'Phone', 'Website', 'City'],
      totalRows: 22,
      validRows: 18,
      duplicateRows: 2,
      rejectedRows: 2,
      previewRows: Array.from({ length: 20 }, (_, i) => ({
        rowNumber: i + 2,
        businessName: `Preview Clinic ${i + 1}`,
        email: i === 19 ? 'invalid-email' : `contact${i + 1}@clinic.example`,
        phone: `+880 1711-0000${String(i).padStart(2, '0')}`,
        website: i % 3 === 0 ? '' : `https://clinic${i + 1}.example`,
        city: 'Dhaka',
        status: i === 19 ? 'REJECTED' : i === 18 ? 'DUPLICATE' : 'VALID',
        reason: i === 19 ? 'Invalid email syntax' : i === 18 ? 'Duplicate domain' : null,
      })),
    });
  }),

  http.post(`${API}/leads/import/commit`, () => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    const run = {
      id: `imp-${Date.now()}`,
      fileName: 'uploaded-leads.csv',
      status: 'COMPLETED' as const,
      totalRows: 22,
      validRows: 18,
      duplicateRows: 2,
      rejectedRows: 2,
      createdAt: new Date().toISOString(),
    };
    importsStore = [run, ...importsStore];
    return HttpResponse.json({ importId: run.id, imported: 18, updated: 0, skipped: 4 });
  }),

  http.get(`${API}/imports/:id/rejected-report`, () => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    const csv = 'Row,Business Name,Email,Reason\n21,Preview Clinic 20,invalid-email,Invalid email syntax\n';
    return new HttpResponse(csv, {
      status: 200,
      headers: { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="rejected-rows.csv"' },
    });
  }),

  // Area Search
  http.get(`${API}/search/runs`, () => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    return HttpResponse.json({ runs: searchRunsStore });
  }),

  http.post(`${API}/search/runs`, async ({ request }) => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    const body = (await request.json().catch(() => ({}))) as {
      area?: string;
      category?: string;
      keyword?: string;
      excludeFunctionalWebsites?: boolean;
    };
    const run = {
      id: `srch-${Date.now()}`,
      area: body.area || 'Dhaka',
      category: body.category || 'Restaurant',
      keyword: body.keyword || null,
      excludeFunctionalWebsites: body.excludeFunctionalWebsites ?? true,
      status: 'COMPLETED' as const,
      progressPct: 100,
      gridCellsTotal: 9,
      gridCellsCompleted: 9,
      foundCount: 16,
      createdCount: 11,
      skippedCount: 5,
      createdAt: new Date().toISOString(),
    };
    searchRunsStore = [run, ...searchRunsStore];
    return HttpResponse.json({ run }, { status: 201 });
  }),

  // Templates
  http.get(`${API}/templates`, () => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    return HttpResponse.json(templatesStore);
  }),

  http.post(`${API}/templates`, async ({ request }) => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
      headers?: string[];
      columnMapping?: Record<string, string | null>;
    };
    const headers = body.headers ?? [];
    const columnMapping = body.columnMapping ?? {};
    const unsupportedColumns = headers.filter((h) => !columnMapping[h]);
    const tpl = {
      id: `tpl-${Date.now()}`,
      name: body.name || 'Untitled Template',
      headers,
      columnMapping,
      unsupportedColumns,
      createdAt: new Date().toISOString(),
    };
    templatesStore = [tpl, ...templatesStore];
    return HttpResponse.json({ template: tpl }, { status: 201 });
  }),

  http.patch(`${API}/templates/:id`, async ({ params, request }) => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    const body = (await request.json().catch(() => ({}))) as Partial<(typeof templatesStore)[0]>;
    templatesStore = templatesStore.map((t) => (t.id === params.id ? { ...t, ...body } : t));
    const found = templatesStore.find((t) => t.id === params.id);
    return HttpResponse.json({ template: found });
  }),

  http.delete(`${API}/templates/:id`, ({ params }) => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    templatesStore = templatesStore.filter((t) => t.id !== params.id);
    return HttpResponse.json({ deleted: true });
  }),

  // Exports
  http.get(`${API}/exports`, () => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    return HttpResponse.json(exportsStore);
  }),

  http.post(`${API}/exports`, async ({ request }) => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    const body = (await request.json().catch(() => ({}))) as {
      templateId?: string;
      selectedColumns?: string[];
    };
    const id = `exp-${Date.now()}`;
    const job = {
      id,
      status: 'COMPLETED' as const,
      templateId: body.templateId ?? null,
      templateName: body.templateId
        ? templatesStore.find((t) => t.id === body.templateId)?.name ?? 'Template Export'
        : 'Custom Export',
      rowCount: leadsStore.length,
      selectedColumns: body.selectedColumns ?? ['businessName', 'email', 'emailStatus'],
      downloadUrl: `/api/exports/${id}/download`,
      downloadExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      errorMessage: null,
      createdAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
    };
    exportsStore = [job, ...exportsStore];
    return HttpResponse.json(
      { exportId: id, status: job.status, downloadUrl: job.downloadUrl, export: job },
      { status: 202 },
    );
  }),

  http.get(`${API}/exports/:exportId/download`, ({ params }) => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    if (params.exportId === 'exp-mock-expired') {
      return HttpResponse.json({ error: 'Export link expired' }, { status: 410 });
    }
    return new HttpResponse(new Uint8Array([80, 75, 3, 4]), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${params.exportId}.xlsx"`,
      },
    });
  }),

  // Audits & Drafts
  http.get(`${API}/ai-analysis`, () => {
    const guard = requireRole(['ADMIN', 'MANAGER', 'VIEWER']);
    if (guard) return guard;
    return HttpResponse.json(leadsStore.filter((l) => (l.websiteAudits ?? []).length > 0));
  }),

  http.post(`${API}/ai-analysis/lead/:leadId`, ({ params }) => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    const lead = leadsStore.find((l) => l.id === params.leadId);
    return HttpResponse.json({
      audit: lead?.websiteAudits?.[0] ?? MOCK_LEADS[0].websiteAudits![0],
    });
  }),

  http.get(`${API}/email-drafts`, () => {
    const guard = requireRole(['ADMIN', 'MANAGER', 'VIEWER']);
    if (guard) return guard;
    return HttpResponse.json({
      drafts: draftsStore,
      bulkApprovalSampleRule: { minSampleRatio: 0.2, minSampleCount: 2 },
    });
  }),

  http.patch(`${API}/email-drafts/:id`, async ({ params, request }) => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    const body = (await request.json().catch(() => ({}))) as { subject?: string; bodyText?: string };
    draftsStore = draftsStore.map((d) =>
      d.id === params.id
        ? { ...d, subject: body.subject ?? d.subject, bodyText: body.bodyText ?? d.bodyText }
        : d,
    );
    return HttpResponse.json(draftsStore.find((d) => d.id === params.id));
  }),

  http.post(`${API}/email-drafts/:id/approve`, ({ params }) => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    draftsStore = draftsStore.map((d) =>
      d.id === params.id && d.status !== 'BLOCKED' ? { ...d, status: 'APPROVED' } : d,
    );
    return HttpResponse.json(draftsStore.find((d) => d.id === params.id));
  }),

  http.post(`${API}/email-drafts/:id/reject`, ({ params }) => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    draftsStore = draftsStore.map((d) => (d.id === params.id ? { ...d, status: 'REJECTED' } : d));
    return HttpResponse.json(draftsStore.find((d) => d.id === params.id));
  }),

  http.post(`${API}/email-drafts/:id/regenerate`, ({ params }) => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    draftsStore = draftsStore.map((d) =>
      d.id === params.id
        ? {
            ...d,
            status: 'DRAFT',
            bodyText: `${d.bodyText ?? ''}\n\n(Regenerated concise variant aligned with audit findings.)`,
          }
        : d,
    );
    return HttpResponse.json(draftsStore.find((d) => d.id === params.id));
  }),

  http.post(`${API}/drafts/bulk-approve`, async ({ request }) => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    const body = (await request.json().catch(() => ({}))) as { draftIds?: string[] };
    const set = new Set(body.draftIds ?? []);
    draftsStore = draftsStore.map((d) =>
      set.has(d.id) && d.status !== 'BLOCKED' ? { ...d, status: 'APPROVED' } : d,
    );
    return HttpResponse.json({ approved: set.size });
  }),

  http.get(`${API}/draft-settings`, () => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    return HttpResponse.json(draftSettingsStore);
  }),

  http.put(`${API}/draft-settings`, async ({ request }) => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    const body = (await request.json().catch(() => ({}))) as Partial<DraftSettings>;
    draftSettingsStore = { ...draftSettingsStore, ...body };
    return HttpResponse.json(draftSettingsStore);
  }),

  // Campaigns
  http.get(`${API}/campaigns`, () => {
    const guard = requireRole(['ADMIN', 'MANAGER', 'VIEWER']);
    if (guard) return guard;
    return HttpResponse.json(campaignsStore);
  }),

  http.get(`${API}/campaigns/:id`, ({ params }) => {
    const guard = requireRole(['ADMIN', 'MANAGER', 'VIEWER']);
    if (guard) return guard;
    const camp = campaignsStore.find((c) => c.id === params.id);
    if (!camp) return HttpResponse.json({ error: 'Campaign not found' }, { status: 404 });
    return HttpResponse.json({
      campaign: camp,
      events: MOCK_DELIVERY_EVENTS.filter((e) => e.campaignId === camp.id),
    });
  }),

  http.post(`${API}/campaigns`, async ({ request }) => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    const body = (await request.json().catch(() => ({}))) as Partial<CampaignRecord>;
    const created: CampaignRecord = {
      id: `camp-${Date.now()}`,
      name: body.name || 'New Outreach Campaign',
      description: body.description ?? null,
      status: 'DRAFT',
      dailyLimit: body.dailyLimit ?? 50,
      timezone: body.timezone ?? 'Asia/Dhaka',
      sendWindow: body.sendWindow ?? '09:00 - 17:00',
      senderIdentity: body.senderIdentity ?? 'outreach@mail.mrminfotech.com',
      trackOpens: body.trackOpens ?? false,
      trackClicks: body.trackClicks ?? false,
      sentCount: 0,
      deliveredCount: 0,
      hardBounceCount: 0,
      complaintCount: 0,
      unsubscribeCount: 0,
      autoPauseReason: null,
      createdAt: new Date().toISOString(),
    };
    campaignsStore = [created, ...campaignsStore];
    return HttpResponse.json(created, { status: 201 });
  }),

  http.post(`${API}/campaigns/:id/:action`, ({ params }) => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    const nextStatus = params.action === 'pause' ? 'PAUSED' : 'RUNNING';
    campaignsStore = campaignsStore.map((c) =>
      c.id === params.id
        ? { ...c, status: nextStatus, autoPauseReason: nextStatus === 'RUNNING' ? null : c.autoPauseReason }
        : c,
    );
    return HttpResponse.json(campaignsStore.find((c) => c.id === params.id));
  }),

  // Sending domains & Suppressions
  http.get(`${API}/sending-accounts`, () => {
    const guard = requireRole(['ADMIN']);
    if (guard) return guard;
    return HttpResponse.json({ domains: domainsStore });
  }),

  http.post(`${API}/sending-accounts/:id/recheck-dns`, ({ params }) => {
    const guard = requireRole(['ADMIN']);
    if (guard) return guard;
    domainsStore = domainsStore.map((d) =>
      d.id === params.id
        ? { ...d, dkimStatus: 'PASS', dmarcStatus: 'PASS', lastCheckedAt: new Date().toISOString() }
        : d,
    );
    return HttpResponse.json(domainsStore.find((d) => d.id === params.id));
  }),

  http.get(`${API}/suppressions`, () => {
    const guard = requireRole(['ADMIN']);
    if (guard) return guard;
    return HttpResponse.json({ entries: suppressionsStore });
  }),

  http.post(`${API}/suppressions`, async ({ request }) => {
    const guard = requireRole(['ADMIN']);
    if (guard) return guard;
    const body = (await request.json().catch(() => ({}))) as { email?: string; reason?: string };
    const cleaned = (body.email ?? '').trim().toLowerCase();
    const item = {
      id: `sup-${Date.now()}`,
      email: cleaned,
      normalizedEmail: cleaned,
      reason: body.reason || 'MANUAL',
      details: 'Added by workspace admin.',
      createdAt: new Date().toISOString(),
    };
    suppressionsStore = [item, ...suppressionsStore];
    return HttpResponse.json(item, { status: 201 });
  }),

  http.delete(`${API}/suppressions/:id`, ({ params }) => {
    const guard = requireRole(['ADMIN']);
    if (guard) return guard;
    suppressionsStore = suppressionsStore.filter((s) => s.id !== params.id);
    return HttpResponse.json({ deleted: true });
  }),

  // Prompt Agent
  http.get(`${API}/agent/runs`, () => {
    const guard = requireRole(['ADMIN', 'MANAGER', 'VIEWER']);
    if (guard) return guard;
    return HttpResponse.json(agentRunsStore);
  }),

  http.get(`${API}/agent/:runId`, ({ params }) => {
    const guard = requireRole(['ADMIN', 'MANAGER', 'VIEWER']);
    if (guard) return guard;
    const run = agentRunsStore.find((r) => r.id === params.runId);
    if (!run) return HttpResponse.json({ error: 'Run not found' }, { status: 404 });
    return HttpResponse.json({ run });
  }),

  http.post(`${API}/agent/plan`, async ({ request }) => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    const body = (await request.json().catch(() => ({}))) as { prompt?: string };
    const prompt = body.prompt ?? '';
    const needsClarification = prompt.trim().length < 15;
    const run = {
      id: `run-${Date.now()}`,
      prompt,
      llmProvider: 'gemini',
      llmModel: 'gemini-2.5-flash',
      status: needsClarification ? ('NEEDS_CLARIFICATION' as const) : ('AWAITING_APPROVAL' as const),
      estimatedLeadCount: 25,
      estimatedCostUsd: 0.084,
      unsupportedFields: [],
      clarifyingQuestion: needsClarification
        ? 'Which city/area and business category should I search?'
        : null,
      parsedPlan: {
        location: 'Dhaka',
        category: 'Business',
        requestedColumns: ['businessName', 'email', 'emailStatus'],
        steps: [
          { tool: 'search_places', description: 'Discover target businesses in specified area.' },
          { tool: 'validate_emails', description: 'Check syntax, MX, disposable, and role status.' },
          { tool: 'export_excel', description: 'Build formula-safe XLSX workbook.' },
        ],
      },
      executionSummary: null,
      createdAt: new Date().toISOString(),
    };
    agentRunsStore = [run, ...agentRunsStore];
    return HttpResponse.json({ run }, { status: 201 });
  }),

  http.post(`${API}/agent/:runId/approve`, ({ params }) => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    agentRunsStore = agentRunsStore.map((r) =>
      r.id === params.runId
        ? {
            ...r,
            status: 'COMPLETED',
            executionSummary: {
              steps: [
                { tool: 'search_places', status: 'ok', note: '25 businesses matched.' },
                { tool: 'validate_emails', status: 'ok', checked: 25, eligibleValidLeads: 18 },
                {
                  tool: 'export_excel',
                  status: 'ok',
                  downloadUrl: '/api/exports/exp-mock-completed/download',
                },
              ],
            },
          }
        : r,
    );
    return HttpResponse.json({ run: agentRunsStore.find((r) => r.id === params.runId) });
  }),

  http.post(`${API}/agent/:runId/reject`, ({ params }) => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    agentRunsStore = agentRunsStore.map((r) =>
      r.id === params.runId ? { ...r, status: 'REJECTED' } : r,
    );
    return HttpResponse.json({ run: agentRunsStore.find((r) => r.id === params.runId) });
  }),

  http.post(`${API}/agent/:runId/clarify`, async ({ params, request }) => {
    const guard = requireRole(['ADMIN', 'MANAGER']);
    if (guard) return guard;
    const body = (await request.json().catch(() => ({}))) as { answer?: string };
    agentRunsStore = agentRunsStore.map((r) =>
      r.id === params.runId
        ? {
            ...r,
            prompt: `${r.prompt} (${body.answer ?? 'Clarified'})`,
            status: 'AWAITING_APPROVAL' as const,
            clarifyingQuestion: null,
          }
        : r,
    );
    return HttpResponse.json({ run: agentRunsStore.find((r) => r.id === params.runId) });
  }),

  // Admin: Jobs, Activity Log, Usage, API Keys, Workspace Settings
  http.get(`${API}/jobs`, () => {
    const guard = requireRole(['ADMIN']);
    if (guard) return guard;
    return HttpResponse.json({ jobs: MOCK_JOBS });
  }),

  http.get(`${API}/audit-logs`, () => {
    const guard = requireRole(['ADMIN']);
    if (guard) return guard;
    return HttpResponse.json({ logs: MOCK_AUDIT_LOGS });
  }),

  http.get(`${API}/usage/analytics`, () => {
    const guard = requireRole(['ADMIN']);
    if (guard) return guard;
    return HttpResponse.json(MOCK_USAGE);
  }),

  http.get(`${API}/api-keys`, () => {
    const guard = requireRole(['ADMIN']);
    if (guard) return guard;
    return HttpResponse.json({ keys: apiKeysStore });
  }),

  http.post(`${API}/api-keys`, async ({ request }) => {
    const guard = requireRole(['ADMIN']);
    if (guard) return guard;
    const body = (await request.json().catch(() => ({}))) as { name?: string; scopes?: string[] };
    const created = {
      id: `key-${Date.now()}`,
      name: body.name || 'Workspace Key',
      prefix: 'mrm_live_',
      last4: '9f2c',
      scopes: body.scopes ?? ['leads:read'],
      createdAt: new Date().toISOString(),
      revokedAt: null,
    };
    apiKeysStore = [created, ...apiKeysStore];
    return HttpResponse.json(
      { key: created, oneTimePlaintextKey: 'mrm_live_dev_only_example_token_9f2c' },
      { status: 201 },
    );
  }),

  http.delete(`${API}/api-keys/:id`, ({ params }) => {
    const guard = requireRole(['ADMIN']);
    if (guard) return guard;
    apiKeysStore = apiKeysStore.map((k) =>
      k.id === params.id ? { ...k, revokedAt: new Date().toISOString() } : k,
    );
    return HttpResponse.json({ revoked: true });
  }),

  http.get(`${API}/workspace`, () => {
    const guard = requireRole(['ADMIN']);
    if (guard) return guard;
    return HttpResponse.json(workspaceSettingsStore);
  }),

  http.patch(`${API}/workspace`, async ({ request }) => {
    const guard = requireRole(['ADMIN']);
    if (guard) return guard;
    const body = (await request.json().catch(() => ({}))) as Partial<typeof workspaceSettingsStore>;
    workspaceSettingsStore = { ...workspaceSettingsStore, ...body };
    return HttpResponse.json(workspaceSettingsStore);
  }),

  // Public forms & Unsubscribe
  http.post(`${API}/public/contact`, () =>
    HttpResponse.json({ received: true, referenceId: `CNT-${Date.now()}` }, { status: 201 }),
  ),

  http.post(`${API}/public/data-deletion`, () =>
    HttpResponse.json({ received: true, referenceId: `DEL-${Date.now()}` }, { status: 201 }),
  ),

  http.post(`${API}/public/unsubscribe`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as { token?: string };
    if (!body.token || body.token.length < 16) {
      return HttpResponse.json({ error: 'Invalid or expired unsubscribe token.' }, { status: 400 });
    }
    return HttpResponse.json({ unsubscribed: true, email: 'o***@surmabakery.example' });
  }),
];
