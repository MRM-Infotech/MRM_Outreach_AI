import { SiteFooter } from '@/components/layout/site-footer';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen flex flex-col overflow-x-clip bg-[#0B0B0C] text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div className="liquid-orb-lime absolute -top-28 -left-24 h-96 w-96 rounded-full" />
        <div className="liquid-orb-cool absolute right-[-6rem] bottom-[-6rem] h-[28rem] w-[28rem] rounded-full" />
      </div>
      <div className="relative z-10 flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">{children}</div>
      </div>
      <div className="relative z-10">
        <SiteFooter />
      </div>
    </div>
  );
}
