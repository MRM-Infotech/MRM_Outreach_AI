'use client';

import { useParams } from 'next/navigation';
import { EmailStudioWorkspace } from '@/components/email/email-studio-workspace';

export default function EmailStudioDetailPage() {
  const params = useParams();
  const id = typeof params?.id === 'string' ? params.id : undefined;
  return <EmailStudioWorkspace initialDraftId={id} />;
}
