import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function toSafeHttpUrl(rawUrl?: string | null): string | null {
  if (!rawUrl || !rawUrl.trim()) return null;
  const trimmed = rawUrl.trim();
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function computeIcpScore(lead: {
  businessEmail?: string | null;
  website?: string | null;
  businessPhone?: string | null;
  businessCategory?: string | null;
  problem?: string | null;
  aiSummary?: string | null;
  status?: string;
}): { score: number; tier: "High" | "Medium" | "Low" } {
  let score = 20;
  if (lead.businessEmail) score += 25;
  if (lead.website) score += 15;
  if (lead.businessPhone) score += 10;
  if (lead.businessCategory) score += 10;
  if (lead.problem || lead.aiSummary) score += 10;
  if (lead.status === "QUALIFIED" || lead.status === "ANALYZED" || lead.status === "REPLIED" || lead.status === "CONVERTED") {
    score += 10;
  }
  const clamped = Math.min(100, score);
  const tier = clamped >= 75 ? "High" : clamped >= 50 ? "Medium" : "Low";
  return { score: clamped, tier };
}
