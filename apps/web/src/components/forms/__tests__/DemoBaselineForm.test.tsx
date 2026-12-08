import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DemoBaselineForm } from '../DemoBaselineForm';

describe('DemoBaselineForm (reusable accessible form pattern)', () => {
  it('renders accessible labels, instructions, and validates required fields with field-tied errors', async () => {
    const user = userEvent.setup();
    const handler = vi.fn();

    render(<DemoBaselineForm onVerifyConnectivity={handler} />);

    // Accessible labels exist
    const workspaceInput = screen.getByLabelText(/Workspace Name/i);
    const emailInput = screen.getByLabelText(/Work Email/i);
    const cityInput = screen.getByLabelText(/Target City/i);

    expect(workspaceInput).toHaveAttribute('aria-describedby', 'baseline-workspace-name-hint');
    expect(emailInput).toHaveAttribute('aria-describedby', 'baseline-contact-email-hint');
    expect(cityInput).toHaveAttribute('aria-describedby', 'baseline-target-city-hint');

    // Submit empty form -> shows accessible role="alert" validation messages and does NOT call handler
    await user.click(screen.getByRole('button', { name: /Validate & Check API/i }));

    expect(await screen.findByText(/Workspace name must be at least 2 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/Enter a valid work email address/i)).toBeInTheDocument();
    expect(screen.getByText(/Enter a target city or area/i)).toBeInTheDocument();
    expect(workspaceInput).toHaveAttribute('aria-invalid', 'true');
    expect(handler).not.toHaveBeenCalled();
  });

  it('disables submit button while pending and displays success feedback', async () => {
    const user = userEvent.setup();
    let resolvePromise: ((val: any) => void) | undefined;

    const pendingHandler = vi.fn(
      () =>
        new Promise<any>((resolve) => {
          resolvePromise = resolve;
        }),
    );

    render(<DemoBaselineForm onVerifyConnectivity={pendingHandler} />);

    await user.type(screen.getByLabelText(/Workspace Name/i), 'MRM Infotech');
    await user.type(screen.getByLabelText(/Work Email/i), 'ops@mrminfotech.example');
    await user.type(screen.getByLabelText(/Target City/i), 'Dhanmondi');

    const submitBtn = screen.getByRole('button', { name: /Validate & Check API/i });
    await user.click(submitBtn);

    // Button disables & shows loading text while request is in flight
    await waitFor(() => {
      expect(submitBtn).toBeDisabled();
      expect(submitBtn).toHaveTextContent(/Checking API/i);
    });

    resolvePromise?.({
      ok: true,
      status: 200,
      data: { status: 'ok', timestamp: new Date().toISOString() },
      error: null,
      errorDetail: null,
      requestId: 'req-123',
    });

    expect(
      await screen.findByText(/Validated "MRM Infotech" \(ADMIN\) and confirmed backend health OK/i),
    ).toBeInTheDocument();
    expect(submitBtn).not.toBeDisabled();
  });

  it('handles network errors gracefully with a clear alert message', async () => {
    const user = userEvent.setup();
    const failingHandler = vi.fn().mockResolvedValue({
      ok: false,
      status: 0,
      data: null,
      error: 'Unable to reach the API server. Confirm the backend is running and try again.',
      errorDetail: null,
      requestId: null,
    });

    render(<DemoBaselineForm onVerifyConnectivity={failingHandler} />);

    await user.type(screen.getByLabelText(/Workspace Name/i), 'MRM Infotech');
    await user.type(screen.getByLabelText(/Work Email/i), 'ops@mrminfotech.example');
    await user.type(screen.getByLabelText(/Target City/i), 'Sylhet');

    await user.click(screen.getByRole('button', { name: /Validate & Check API/i }));

    expect(
      await screen.findByText(/Unable to reach the API server/i),
    ).toBeInTheDocument();
  });
});
