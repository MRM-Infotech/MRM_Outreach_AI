'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { z } from 'zod';
import {
  Check,
  Copy,
  KeyRound,
  Plus,
  Save,
  Settings,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  apiKeySchema,
  usageSummarySchema,
  type ApiKeyRecord,
  type UsageSummary,
} from '@/contracts';
import { apiRequest } from '@/lib/api-client';
import { useCan } from '@/lib/auth-context';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import {
  ForbiddenState,
  LoadingSkeleton,
  NotAvailableState,
  StatusChip,
} from '@/components/ui/StatePanels';
import { useToast } from '@/components/ui/ToastProvider';
import { IntegrationsVaultPanel } from '@/components/settings/IntegrationsVaultPanel';

const workspaceSettingsSchema = z.object({
  name: z.string().default('Workspace'),
  timezone: z.string().default('Asia/Dhaka'),
  dailySendCap: z.coerce.number().default(50),
  llmMonthlyCapUsd: z.coerce.number().default(25),
});

const apiKeysListSchema = z.union([
  z.array(apiKeySchema),
  z.object({ keys: z.array(apiKeySchema).default([]) }).transform((v) => v.keys),
  z.object({ data: z.array(apiKeySchema).default([]) }).transform((v) => v.data),
]);

const createKeyResponseSchema = z.object({
  key: apiKeySchema.optional(),
  oneTimePlaintextKey: z.string().optional(),
});

export default function SettingsWorkspace() {
  const canManageWorkspace = useCan('workspace:settings');
  const canManageKeys = useCan('admin:api_keys');
  const toast = useToast();

  // Workspace settings
  const [wsName, setWsName] = useState('MRM Infotech Workspace');
  const [timezone, setTimezone] = useState('Asia/Dhaka');
  const [dailySendCap, setDailySendCap] = useState('50');
  const [llmMonthlyCapUsd, setLlmMonthlyCapUsd] = useState('25');
  const [wsLoading, setWsLoading] = useState(true);
  const [wsSaving, setWsSaving] = useState(false);
  const [wsMissing, setWsMissing] = useState(false);

  // Usage
  const [usage, setUsage] = useState<UsageSummary | null>(null);

  // API keys
  const [keys, setKeys] = useState<ApiKeyRecord[]>([]);
  const [keysMissing, setKeysMissing] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [creatingKey, setCreatingKey] = useState(false);
  const [oneTimeKey, setOneTimeKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<ApiKeyRecord | null>(null);
  const [revoking, setRevoking] = useState(false);

  const loadAll = useCallback(async () => {
    setWsLoading(true);
    const [wsRes, usageRes, keysRes] = await Promise.all([
      apiRequest('/workspace', { method: 'GET', schema: workspaceSettingsSchema, maxGetRetries: 0 }),
      apiRequest('/usage/analytics', { method: 'GET', schema: usageSummarySchema, maxGetRetries: 0 }),
      canManageKeys
        ? apiRequest('/api-keys', { method: 'GET', schema: apiKeysListSchema, maxGetRetries: 0 })
        : Promise.resolve(null),
    ]);

    if (wsRes.ok && wsRes.data) {
      setWsName(wsRes.data.name);
      setTimezone(wsRes.data.timezone);
      setDailySendCap(String(wsRes.data.dailySendCap));
      setLlmMonthlyCapUsd(String(wsRes.data.llmMonthlyCapUsd));
      setWsMissing(false);
    } else if (wsRes.status === 404 || wsRes.status === 501) {
      setWsMissing(true);
    }

    if (usageRes.ok && usageRes.data) {
      setUsage(usageRes.data);
    }

    if (keysRes) {
      if (keysRes.ok && keysRes.data) {
        setKeys(keysRes.data);
        setKeysMissing(false);
      } else if (keysRes.status === 404 || keysRes.status === 501) {
        setKeysMissing(true);
      }
    }

    setWsLoading(false);
  }, [canManageKeys]);

  useEffect(() => {
    if (canManageWorkspace) {
      void loadAll();
    } else {
      setWsLoading(false);
    }
  }, [canManageWorkspace, loadAll]);

  if (!canManageWorkspace) {
    return (
      <ForbiddenState message="Workspace configuration, quotas, and API keys are restricted to Admins." />
    );
  }

  const handleSaveWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (wsSaving) return;
    setWsSaving(true);
    setWsMissing(false);
    const res = await apiRequest('/workspace', {
      method: 'PATCH',
      body: {
        name: wsName.trim(),
        timezone,
        dailySendCap: Number(dailySendCap),
        llmMonthlyCapUsd: Number(llmMonthlyCapUsd),
      },
      schema: workspaceSettingsSchema,
    });
    setWsSaving(false);

    if (res.ok) {
      toast.success('Workspace settings saved.');
    } else if (res.status === 404 || res.status === 501) {
      setWsMissing(true);
    } else {
      toast.error(res.error ?? 'Could not save workspace settings.');
    }
  };

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newKeyName.trim();
    if (!cleaned || creatingKey) return;
    setCreatingKey(true);
    setKeysMissing(false);
    const res = await apiRequest('/api-keys', {
      method: 'POST',
      body: { name: cleaned, scopes: ['leads:read', 'exports:read'] },
      schema: createKeyResponseSchema,
    });
    setCreatingKey(false);

    if (res.ok && res.data) {
      if (res.data.oneTimePlaintextKey) {
        setOneTimeKey(res.data.oneTimePlaintextKey);
        setCopiedKey(false);
      }
      setNewKeyName('');
      toast.success('API key generated. Copy the plaintext secret once now.');
      await loadAll();
    } else if (res.status === 404 || res.status === 501) {
      setKeysMissing(true);
    } else {
      toast.error(res.error ?? 'Could not generate API key.');
    }
  };

  const handleCopyOneTimeKey = async () => {
    if (!oneTimeKey) return;
    try {
      await navigator.clipboard.writeText(oneTimeKey);
      setCopiedKey(true);
      toast.success('Copied API key to clipboard.');
    } catch {
      toast.error('Clipboard access denied. Copy the key manually.');
    }
  };

  const handleRevokeKey = async () => {
    if (!revokeTarget || revoking) return;
    setRevoking(true);
    const res = await apiRequest(`/api-keys/${encodeURIComponent(revokeTarget.id)}`, {
      method: 'DELETE',
    });
    setRevoking(false);
    setRevokeTarget(null);

    if (res.ok) {
      toast.success(`Revoked API key "${revokeTarget.name}".`);
      await loadAll();
    } else if (res.status === 404 || res.status === 501) {
      setKeysMissing(true);
    } else {
      toast.error(res.error ?? 'Could not revoke API key.');
    }
  };

  if (wsLoading) return <LoadingSkeleton rows={5} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-headline text-2xl font-bold tracking-tight text-[#1B1B24]">
          Workspace Settings &amp; API Keys
        </h1>
        <p className="mt-1 text-sm text-[#464555]">
          Manage workspace limits, LLM spend guardrails, and scoped API keys. Plaintext keys are displayed once at creation and never retrievable afterwards.
        </p>
      </div>

      {/* Usage Overview */}
      {usage && (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
            <p className="text-xs text-[#464555]">LLM Spend This Month</p>
            <p className="mt-1 font-headline text-xl font-bold text-[#1B1B24]">
              ${usage.llmCostUsd.toFixed(2)} / ${usage.llmMonthlyCapUsd.toFixed(2)}
            </p>
          </div>
          <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
            <p className="text-xs text-[#464555]">Emails Sent Today</p>
            <p className="mt-1 font-headline text-xl font-bold text-[#3525CD]">
              {usage.emailsSentToday} / {usage.dailySendCap}
            </p>
          </div>
          <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
            <p className="text-xs text-[#464555]">Bounce Rate</p>
            <p className="mt-1 font-headline text-xl font-bold text-[#1B1B24]">
              {usage.bounceRatePct.toFixed(2)}%
            </p>
          </div>
          <div className="rounded-xl border border-[#E3E0F4] bg-white p-4">
            <p className="text-xs text-[#464555]">Active Members</p>
            <p className="mt-1 font-headline text-xl font-bold text-[#1B1B24]">
              {usage.activeUsersCount}
            </p>
          </div>
        </section>
      )}

      {/* Workspace Settings Form */}
      <section className="rounded-xl border border-[#E3E0F4] bg-white p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Settings className="h-4 w-4 text-[#3525CD]" aria-hidden="true" />
          <h2 className="font-headline text-base font-semibold text-[#1B1B24]">
            Workspace Guardrails
          </h2>
        </div>

        {wsMissing && (
          <NotAvailableState
            feature="Workspace settings updates"
            endpoint="GET/PATCH /api/workspace"
            gapId="GAP-F7-04"
          />
        )}

        <form onSubmit={handleSaveWorkspace} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="ws-name" className="mb-1 block text-xs font-medium text-[#1B1B24]">
              Workspace Name
            </label>
            <input
              id="ws-name"
              type="text"
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
              className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
            />
          </div>
          <div>
            <label htmlFor="ws-tz" className="mb-1 block text-xs font-medium text-[#1B1B24]">
              Default Timezone
            </label>
            <select
              id="ws-tz"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
            >
              <option value="Asia/Dhaka">Asia/Dhaka (UTC+6)</option>
              <option value="UTC">UTC</option>
              <option value="America/New_York">America/New_York</option>
              <option value="Europe/London">Europe/London</option>
            </select>
          </div>
          <div>
            <label htmlFor="ws-daily-cap" className="mb-1 block text-xs font-medium text-[#1B1B24]">
              Workspace Daily Send Cap
            </label>
            <input
              id="ws-daily-cap"
              type="number"
              min={1}
              max={1000}
              value={dailySendCap}
              onChange={(e) => setDailySendCap(e.target.value)}
              className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 font-mono text-sm text-[#1B1B24]"
            />
          </div>
          <div>
            <label htmlFor="ws-llm-cap" className="mb-1 block text-xs font-medium text-[#1B1B24]">
              Monthly LLM Budget Cap (USD)
            </label>
            <input
              id="ws-llm-cap"
              type="number"
              min={1}
              max={10000}
              value={llmMonthlyCapUsd}
              onChange={(e) => setLlmMonthlyCapUsd(e.target.value)}
              className="w-full rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 font-mono text-sm text-[#1B1B24]"
            />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" variant="primary" loading={wsSaving} loadingText="Saving...">
              <Save className="h-4 w-4" aria-hidden="true" />
              Save Workspace Settings
            </Button>
          </div>
        </form>
      </section>

      {/* API Keys Management */}
      {canManageKeys && (
        <section className="rounded-xl border border-[#E3E0F4] bg-white p-6 space-y-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#3525CD]" aria-hidden="true" />
            <h2 className="font-headline text-base font-semibold text-[#1B1B24]">
              Workspace API Keys (Masked)
            </h2>
          </div>

          {keysMissing && (
            <NotAvailableState
              feature="Workspace API key lifecycle"
              endpoint="GET/POST /api/api-keys & DELETE /api/api-keys/:id"
              gapId="GAP-F7-03"
            />
          )}

          {/* One-Time Key Reveal Banner */}
          {oneTimeKey && (
            <div
              role="alert"
              className="rounded-xl border border-[#78350F]/40 bg-[#FEF3C7] p-4 space-y-2.5 text-xs text-[#78350F]"
            >
              <div className="flex items-start gap-2">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Copy your new API key now — it will only be shown once</p>
                  <p>For security, only a hash and the last 4 characters are stored after you dismiss this notice.</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <code className="rounded bg-white px-3 py-1.5 font-mono text-xs text-[#1B1B24] break-all">
                  {oneTimeKey}
                </code>
                <Button variant="secondary" size="sm" onClick={handleCopyOneTimeKey}>
                  {copiedKey ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy Key
                    </>
                  )}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setOneTimeKey(null)}>
                  Dismiss
                </Button>
              </div>
            </div>
          )}

          <form onSubmit={handleCreateKey} className="flex flex-col gap-2 sm:flex-row">
            <label htmlFor="new-api-key-name" className="sr-only">
              API Key Name
            </label>
            <input
              id="new-api-key-name"
              type="text"
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              placeholder="Key name (e.g. CRM Export Sync)"
              className="flex-1 rounded-lg border border-[#E3E0F4] bg-white px-3 py-2 text-sm text-[#1B1B24]"
            />
            <Button
              type="submit"
              variant="primary"
              disabled={newKeyName.trim().length < 2}
              loading={creatingKey}
              loadingText="Creating..."
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create API Key
            </Button>
          </form>

          {keys.length > 0 && (
            <div className="overflow-x-auto rounded-lg border border-[#E3E0F4]">
              <table className="min-w-full divide-y divide-[#E3E0F4] text-left text-xs">
                <thead className="bg-[#F8F7FC] text-[#464555]">
                  <tr>
                    <th scope="col" className="px-3.5 py-2.5 font-medium">Name</th>
                    <th scope="col" className="px-3.5 py-2.5 font-medium">Masked Token</th>
                    <th scope="col" className="px-3.5 py-2.5 font-medium">Status</th>
                    <th scope="col" className="px-3.5 py-2.5 font-medium">Created</th>
                    <th scope="col" className="px-3.5 py-2.5 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E0F4] bg-white">
                  {keys.map((key) => {
                    const isRevoked = Boolean(key.revokedAt);
                    return (
                      <tr key={key.id}>
                        <td className="px-3.5 py-2.5 font-medium text-[#1B1B24]">{key.name}</td>
                        <td className="px-3.5 py-2.5 font-mono text-[#464555]">
                          {key.prefix}••••••••{key.last4}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <StatusChip
                            tone={isRevoked ? 'danger' : 'success'}
                            label={isRevoked ? 'Revoked' : 'Active'}
                          />
                        </td>
                        <td className="px-3.5 py-2.5 text-[#464555]">
                          {new Date(key.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-3.5 py-2.5">
                          {isRevoked ? (
                            <span className="text-[#464555]">—</span>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setRevokeTarget(key)}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-[#93000A]" aria-hidden="true" />
                              Revoke
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {canManageKeys && <IntegrationsVaultPanel />}

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        title="Revoke API key permanently?"
        description={`Any integration using "${revokeTarget?.name ?? ''}" (${revokeTarget?.prefix ?? ''}••••${revokeTarget?.last4 ?? ''}) will immediately stop authenticating.`}
        confirmLabel="Revoke Key"
        variant="danger"
        loading={revoking}
        onConfirm={handleRevokeKey}
        onCancel={() => setRevokeTarget(null)}
      />
    </div>
  );
}
