"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, AlertCircle, Loader2, Sparkles } from "lucide-react";
import { apiClient } from "@/lib/api";
import { SiteFooter } from "@/components/layout/site-footer";

function UnsubscribeContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("Processing your unsubscribe request...");
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function processUnsubscribe() {
      if (!token || token.length < 16) {
        if (active) {
          setStatus("error");
          setMessage("Invalid or missing unsubscribe token.");
        }
        return;
      }

      try {
        const res = await apiClient.post<{
          success: boolean;
          email?: string;
          message?: string;
        }>("/public/unsubscribe", { token });

        if (!active) return;
        if (res.data?.success) {
          setStatus("success");
          setEmail(res.data.email || null);
          setMessage(
            res.data.message || "You have been unsubscribed from future outreach emails.",
          );
        } else {
          setStatus("error");
          setMessage(res.data?.message || "This unsubscribe link is invalid or has expired.");
        }
      } catch {
        if (active) {
          setStatus("error");
          setMessage("Unable to process your unsubscribe request right now.");
        }
      }
    }

    processUnsubscribe();
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-neutral-800 bg-neutral-900 p-8 text-center shadow-2xl">
        <Link
          href="/"
          className="mx-auto mb-6 inline-flex items-center gap-2 text-xs font-semibold text-neutral-300 hover:text-white"
        >
          <Sparkles className="h-4 w-4 text-blue-400" />
          MRM Outreach AI
        </Link>

        {status === "loading" && (
          <div className="space-y-3">
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-blue-500" />
            <h1 className="text-xl font-bold text-white">Updating Preferences</h1>
            <p className="text-sm text-neutral-400">{message}</p>
          </div>
        )}

        {status === "success" && (
          <div className="space-y-3">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
            <h1 className="text-xl font-bold text-white">Unsubscribed Successfully</h1>
            <p className="text-sm text-neutral-300">
              {email ? (
                <>
                  <span className="font-semibold text-white">{email}</span> has been added to our
                  suppression list.{" "}
                </>
              ) : null}
              {message}
            </p>
            <div className="pt-2">
              <span className="inline-block rounded-full bg-emerald-950 px-3 py-1 text-xs font-medium text-emerald-300 border border-emerald-700/40">
                CAN-SPAM Compliant
              </span>
            </div>
          </div>
        )}

        {status === "error" && (
          <div className="space-y-3">
            <AlertCircle className="mx-auto h-10 w-10 text-rose-400" />
            <h1 className="text-xl font-bold text-white">Unable to Unsubscribe</h1>
            <p className="text-sm text-neutral-400">{message}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function UnsubscribePage() {
  return (
    <div className="min-h-screen flex flex-col bg-neutral-950 text-neutral-100">
      <Suspense
        fallback={
          <div className="flex flex-1 items-center justify-center text-sm text-neutral-400">
            Loading...
          </div>
        }
      >
        <UnsubscribeContent />
      </Suspense>
      <SiteFooter />
    </div>
  );
}
