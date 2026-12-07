import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { Providers } from "@/lib/providers";
import { CookieConsentBanner } from "@/components/layout/cookie-consent-banner";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "MRM Outreach AI — B2B Lead Intelligence & Smart Outreach",
    template: "%s | MRM Outreach AI",
  },
  description:
    "AI-powered B2B lead collection, website audit intelligence, and compliant email outreach platform by MRM InfoTech.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full bg-[#0B0B0C] text-white antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#0B0B0C] text-white antialiased overflow-x-hidden">
        <Providers>
          {children}
          <Toaster richColors position="top-right" />
          <CookieConsentBanner />
        </Providers>
      </body>
    </html>
  );
}
