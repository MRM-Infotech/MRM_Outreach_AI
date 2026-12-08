import type { Metadata } from 'next';
import { Radio_Canada_Big, Red_Hat_Mono, Red_Hat_Text } from 'next/font/google';
import './globals.css';
import { MockProvider } from '@/mocks/MockProvider';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { AuthProvider } from '@/lib/auth-context';

const redHatText = Red_Hat_Text({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-headline',
});

const radioCanadaBig = Radio_Canada_Big({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-body',
});

const redHatMono = Red_Hat_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  title: {
    default: 'MRM Outreach AI — Lead Generation & Safe Outreach',
    template: '%s | MRM Outreach AI',
  },
  description:
    'Traceable B2B lead discovery, 4-state email validation, formula-safe Excel exports, website audits, and human-reviewed Amazon SES outreach.',
  icons: {
    icon: '/icon.svg',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${redHatText.variable} ${radioCanadaBig.variable} ${redHatMono.variable}`}
    >
      <body
        suppressHydrationWarning
        className="bg-[#F8F7FC] font-sans text-[#1B1B24] antialiased"
      >
        <MockProvider>
          <ToastProvider>
            <AuthProvider>{children}</AuthProvider>
          </ToastProvider>
        </MockProvider>
      </body>
    </html>
  );
}
