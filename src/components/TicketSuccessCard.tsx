"use client";

import { Check, CheckCircle2, Copy, Home, ClipboardList } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { CategoryBadge } from "@/components/CategoryBadge";
import { StatusBadge } from "@/components/StatusBadge";

interface TicketSuccessCardProps {
  trackingCode: string;
  title: string;
  category: string;
  status: string;
  unitNumber: string;
}

export function TicketSuccessCard({
  trackingCode,
  title,
  category,
  status,
  unitNumber,
}: TicketSuccessCardProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(trackingCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may fail in non-HTTPS contexts; ignore silently
    }
  }

  return (
    <main className="flex min-h-dvh flex-col justify-center px-5 py-8">
      <section className="rounded-3xl border border-slate-200/80 bg-white p-6 text-center shadow-sm">
        {/* Green Circular Checkmark */}
        <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/70">
          <CheckCircle2 className="h-11 w-11" />
        </div>

        <h1 className="text-xl font-bold text-slate-900">
          تیکت با موفقیت ثبت شد
        </h1>
        <p className="mt-1.5 text-xs leading-6 text-slate-500">
          درخواست شما برای واحد {unitNumber} در سامانه ثبت گردید و برای مدیر
          ساختمان ارسال شد.
        </p>

        {/* Highlighted Tracking Code Card */}
        <div className="mt-6 rounded-2xl border border-blue-100 bg-gradient-to-b from-blue-50/70 to-white p-5 shadow-xs">
          <span className="text-xs font-semibold text-slate-500">
            کد رهگیری
          </span>

          <div className="mt-2 flex items-center justify-center gap-2.5">
            <span
              dir="ltr"
              className="font-mono text-2xl font-extrabold tracking-wider text-[#1E3A8A]"
            >
              {trackingCode}
            </span>
          </div>

          <button
            type="button"
            onClick={handleCopyCode}
            className={`mt-3 inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
              copied
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>کپی شد</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>کپی کد رهگیری</span>
              </>
            )}
          </button>

          <div className="mt-4 flex justify-center">
            <StatusBadge status={status} prefix="وضعیت: " variant="solid" />
          </div>
        </div>

        {/* Summary */}
        <div className="mt-4 rounded-xl border border-slate-200/70 bg-slate-50/80 p-3.5 text-right">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800">
              {title}
            </span>
            <CategoryBadge category={category} />
          </div>
        </div>

        {/* Actions */}
        <div className="mt-6 space-y-2.5">
          <Link
            href="/resident"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] py-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1D4ED8]"
          >
            <Home className="h-4 w-4" />
            <span>بازگشت به پنل</span>
          </Link>

          <Link
            href="/resident?tab=tickets"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            <ClipboardList className="h-4 w-4" />
            <span>مشاهده تیکت‌های من</span>
          </Link>
        </div>
      </section>
    </main>
  );
}
