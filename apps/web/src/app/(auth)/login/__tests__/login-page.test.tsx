import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import LoginPage from '../../../(public)/login/page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams('next=/leads'),
}));

describe('LoginPage (Phase F2 auth form)', () => {
  it('validates empty fields with inline accessible errors', async () => {
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.click(screen.getByRole('button', { name: /Sign in/i }));

    expect(await screen.findByText(/Enter a valid work email address/i)).toBeInTheDocument();
    expect(screen.getByText(/Password must be at least 6 characters/i)).toBeInTheDocument();
  });

  it('displays clear 429 rate-limit message respecting Retry-After', async () => {
    const user = userEvent.setup();
    const origFetch = global.fetch;
    global.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: 'Too many authentication attempts.' }), {
        status: 429,
        headers: { 'content-type': 'application/json', 'retry-after': '60' },
      }),
    );

    try {
      render(<LoginPage />);
      await user.type(screen.getByLabelText(/Work email/i), 'admin@mrm-demo.example');
      await user.type(screen.getByLabelText(/Password/i), 'TestPass!2026');
      await user.click(screen.getByRole('button', { name: /Sign in/i }));

      expect(await screen.findByText(/Too many requests\. Please wait 60 seconds/i)).toBeInTheDocument();
    } finally {
      global.fetch = origFetch;
    }
  });
});
