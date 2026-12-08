'use client';

import React from 'react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

export interface RiskyEmailConfirmDialogProps {
  open: boolean;
  context: 'campaign' | 'export';
  riskyCount?: number;
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

/**
 * Explicit confirmation gate before including RISKY email addresses
 * (catch-all domains, role-based inboxes, or unverified MX responses)
 * in outbound campaigns or Excel exports.
 */
export function RiskyEmailConfirmDialog({
  open,
  context,
  riskyCount,
  loading = false,
  onConfirm,
  onCancel,
}: RiskyEmailConfirmDialogProps) {
  const countPhrase =
    typeof riskyCount === 'number' && riskyCount > 0
      ? `${riskyCount} risky email address${riskyCount === 1 ? '' : 'es'}`
      : 'risky email addresses';

  const description =
    context === 'campaign'
      ? `You are about to include ${countPhrase} (such as catch-all domains or role inboxes) in this outreach campaign. Sending to risky addresses increases bounce rates and can trigger automatic campaign pauses. Confirm that you want to proceed.`
      : `You are about to include ${countPhrase} in this Excel export. Make sure any downstream outreach filters or manually verifies risky contacts before sending. Confirm that you want to include them.`;

  return (
    <ConfirmDialog
      open={open}
      title="Include risky email addresses?"
      description={description}
      confirmLabel={
        context === 'campaign' ? 'Confirm Include in Campaign' : 'Confirm Include in Export'
      }
      cancelLabel="Keep Valid Emails Only"
      variant="danger"
      loading={loading}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
