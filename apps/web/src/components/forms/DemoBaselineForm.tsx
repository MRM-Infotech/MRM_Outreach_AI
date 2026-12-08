'use client';

import React, { useState } from 'react';
import { useForm, type FieldErrors, type Resolver } from 'react-hook-form';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import {
  workspaceIntakeFormSchema,
  type WorkspaceIntakeFormValues,
  type ApiHealthResponse,
} from '@mrm/shared';
import { FormField } from '@/components/ui/FormField';
import { apiRequest, type ApiResult } from '@/lib/api-client';

const workspaceIntakeResolver: Resolver<WorkspaceIntakeFormValues> = async (values) => {
  const parsed = workspaceIntakeFormSchema.safeParse(values);
  if (parsed.success) {
    return { values: parsed.data, errors: {} };
  }
  const fieldErrors: FieldErrors<WorkspaceIntakeFormValues> = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0] as keyof WorkspaceIntakeFormValues | undefined;
    if (field && !fieldErrors[field]) {
      fieldErrors[field] = {
        type: issue.code,
        message: issue.message,
      };
    }
  }
  return { values: {}, errors: fieldErrors };
};

export interface DemoBaselineFormProps {
  /** Optional custom submit handler (used in tests or future Step 2 endpoints). */
  onVerifyConnectivity?: (
    values: WorkspaceIntakeFormValues,
  ) => Promise<ApiResult<ApiHealthResponse>>;
}

export function DemoBaselineForm({ onVerifyConnectivity }: DemoBaselineFormProps) {
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<WorkspaceIntakeFormValues>({
    resolver: workspaceIntakeResolver,
    mode: 'onBlur',
    defaultValues: {
      workspaceName: '',
      contactEmail: '',
      targetCity: '',
      rolePreview: 'ADMIN',
    },
  });

  const onSubmit = async (values: WorkspaceIntakeFormValues) => {
    setStatusMessage(null);
    setSubmitError(null);

    const handler =
      onVerifyConnectivity ?? (() => apiRequest<ApiHealthResponse>('/health', { method: 'GET' }));

    const result = await handler(values);

    if (!result.ok) {
      setSubmitError(result.error ?? 'Could not complete baseline validation check.');
      return;
    }

    setStatusMessage(
      `Validated "${values.workspaceName}" (${values.rolePreview}) and confirmed backend health OK.`,
    );
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      aria-label="Workspace baseline connectivity form"
      className="space-y-4 rounded-xl border border-[#E3E0F4] bg-white p-5 shadow-xs"
    >
      <div>
        <h3 className="font-headline text-base font-semibold text-[#1B1B24]">
          Baseline Form Pattern &amp; API Connectivity Check
        </h3>
        <p className="mt-1 text-xs text-[#464555]">
          Demonstrates shared Zod schema validation, accessible field instructions, pending state
          locking, and resilient error recovery against <code className="font-mono">/api/health</code>.
        </p>
      </div>

      {submitError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-[#BA1A1A]/30 bg-[#FFDAD6] px-3.5 py-2.5 text-xs text-[#93000A]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2 rounded-lg border border-[#15803D]/30 bg-[#DCFCE7] px-3.5 py-2.5 text-xs text-[#14532D]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          id="baseline-workspace-name"
          label="Workspace Name"
          hint="Minimum 2 characters. Shared Zod rule from @mrm/shared."
          error={errors.workspaceName?.message}
          required
        >
          <input
            id="baseline-workspace-name"
            type="text"
            aria-invalid={Boolean(errors.workspaceName)}
            aria-describedby={
              errors.workspaceName
                ? 'baseline-workspace-name-hint baseline-workspace-name-error'
                : 'baseline-workspace-name-hint'
            }
            placeholder="e.g. MRM Infotech"
            className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3 py-2 text-sm text-[#1B1B24] placeholder:text-[#464555]/70 focus:border-[#3525CD] focus:bg-white focus:ring-1 focus:ring-[#3525CD] focus:outline-none"
            {...register('workspaceName')}
          />
        </FormField>

        <FormField
          id="baseline-contact-email"
          label="Work Email"
          hint="Validated client-side for UX; always re-validated server-side."
          error={errors.contactEmail?.message}
          required
        >
          <input
            id="baseline-contact-email"
            type="email"
            autoComplete="email"
            aria-invalid={Boolean(errors.contactEmail)}
            aria-describedby={
              errors.contactEmail
                ? 'baseline-contact-email-hint baseline-contact-email-error'
                : 'baseline-contact-email-hint'
            }
            placeholder="ops@company.example"
            className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3 py-2 text-sm text-[#1B1B24] placeholder:text-[#464555]/70 focus:border-[#3525CD] focus:bg-white focus:ring-1 focus:ring-[#3525CD] focus:outline-none"
            {...register('contactEmail')}
          />
        </FormField>

        <FormField
          id="baseline-target-city"
          label="Target City / Area"
          hint="Used later for bounded Places discovery (Step 3+)."
          error={errors.targetCity?.message}
          required
        >
          <input
            id="baseline-target-city"
            type="text"
            aria-invalid={Boolean(errors.targetCity)}
            aria-describedby={
              errors.targetCity
                ? 'baseline-target-city-hint baseline-target-city-error'
                : 'baseline-target-city-hint'
            }
            placeholder="e.g. Dhanmondi, Dhaka"
            className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3 py-2 text-sm text-[#1B1B24] placeholder:text-[#464555]/70 focus:border-[#3525CD] focus:bg-white focus:ring-1 focus:ring-[#3525CD] focus:outline-none"
            {...register('targetCity')}
          />
        </FormField>

        <FormField
          id="baseline-role-preview"
          label="Workspace Role Preview"
          hint="One unified app — Admin holds all permissions and grants access."
          error={errors.rolePreview?.message}
        >
          <select
            id="baseline-role-preview"
            aria-invalid={Boolean(errors.rolePreview)}
            aria-describedby="baseline-role-preview-hint"
            className="w-full rounded-lg border border-[#E3E0F4] bg-[#F8F7FC] px-3 py-2 text-sm text-[#1B1B24] focus:border-[#3525CD] focus:bg-white focus:ring-1 focus:ring-[#3525CD] focus:outline-none"
            {...register('rolePreview')}
          >
            <option value="ADMIN">Admin (All permissions)</option>
            <option value="MANAGER">Manager (Leads &amp; Campaigns)</option>
            <option value="VIEWER">Viewer (Read-only)</option>
          </select>
        </FormField>
      </div>

      <div className="flex items-center justify-end pt-1">
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#3525CD] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#4F46E5] focus-visible:outline-2 focus-visible:outline-[#3525CD] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          <span>{isSubmitting ? 'Checking API...' : 'Validate & Check API'}</span>
        </button>
      </div>
    </form>
  );
}
