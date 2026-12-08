import { API_BASE_URL } from './env';

export async function downloadLeadsExport(params: {
  format: 'xlsx' | 'csv';
  niche?: string;
  location?: string;
  search?: string;
}) {
  const query = new URLSearchParams({ format: params.format });
  if (params.niche?.trim()) query.set('niche', params.niche.trim());
  if (params.location?.trim()) query.set('location', params.location.trim());
  if (params.search?.trim()) query.set('search', params.search.trim());

  const res = await fetch(`${API_BASE_URL}/leads/export?${query.toString()}`, {
    method: 'GET',
    credentials: 'include',
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(errText || `Export failed (${res.status})`);
  }

  const blob = await res.blob();
  const disposition = res.headers.get('content-disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || `mrm-leads-${Date.now()}.${params.format}`;

  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
}
