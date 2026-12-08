import type { Metadata } from 'next';
import { UnsubscribeClient } from '@/components/public/UnsubscribeClient';

export const metadata: Metadata = {
  title: 'Unsubscribe | MRM Outreach AI',
  description: 'Confirm your opt-out to stop receiving outreach emails.',
  robots: {
    index: false,
    follow: false,
  },
  referrer: 'no-referrer',
};

export default function UnsubscribePage() {
  return <UnsubscribeClient />;
}
