import { cookies } from 'next/headers';
import PublicNavbar from '@/components/public/PublicNavbar';
import PublicFooter from '@/components/public/PublicFooter';

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const isAuthenticated = Boolean(
    cookieStore.get('access_token')?.value ||
      cookieStore.get('token')?.value ||
      cookieStore.get('session')?.value,
  );

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <PublicNavbar initialIsAuthenticated={isAuthenticated} />
      <main className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}
