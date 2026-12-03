import type { Metadata } from 'next';
import TemplateMapperStudio from '@/components/templates/TemplateMapperStudio';

export const metadata: Metadata = {
  title: 'Template Mapper | MRM Outreach AI',
  description:
    'Map custom spreadsheet columns to supported lead fields and generate formula-safe XLSX exports.',
};

export default function TemplatesPage() {
  return <TemplateMapperStudio />;
}
