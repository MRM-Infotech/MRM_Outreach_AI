import type { Metadata } from 'next';
import PromptAgentWorkspace from '@/components/agent/PromptAgentWorkspace';

export const metadata: Metadata = {
  title: 'AI Lead Agent | MRM Outreach AI',
  description:
    'Bounded natural-language lead generation planner with human approval before execution.',
};

export default function AgentPage() {
  return <PromptAgentWorkspace />;
}
