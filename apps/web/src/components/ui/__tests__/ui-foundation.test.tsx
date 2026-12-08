import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '../button';
import { ConfirmDialog } from '../ConfirmDialog';
import { ForbiddenState, StatusChip } from '../StatePanels';
import { maskEmailForViewer } from '@/lib/auth-context';

describe('Phase F1 UI Foundation Components', () => {
  it('Button disables during loading state and prevents double submission', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    render(
      <Button variant="primary" loading loadingText="Saving..." onClick={onClick}>
        Save
      </Button>,
    );

    const btn = screen.getByRole('button', { name: /Saving/i });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('aria-busy', 'true');
    await user.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('ConfirmDialog renders accessible role=dialog and closes on Escape', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    const onConfirm = vi.fn();

    render(
      <ConfirmDialog
        open
        title="Delete lead?"
        description="This action cannot be undone."
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
    await user.keyboard('{Escape}');
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('StatusChip displays icon + text and ForbiddenState renders 403 alert', () => {
    render(
      <div>
        <StatusChip tone="warning" label="RISKY" />
        <ForbiddenState />
      </div>,
    );
    expect(screen.getByText('RISKY')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/403/);
  });

  it('masks lead email addresses cleanly for Viewer role', () => {
    expect(maskEmailForViewer('alice@company.example')).toBe('a***@company.example');
    expect(maskEmailForViewer(null)).toBe('—');
  });
});
