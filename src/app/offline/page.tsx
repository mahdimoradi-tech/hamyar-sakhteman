"use client";

import { RefreshCw, WifiOff } from "lucide-react";

export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-blue-50 text-[#2563EB] shadow-sm border border-blue-100">
        <WifiOff className="h-10 w-10" />
      </div>
      <h1 className="mb-2 text-xl font-bold text-slate-900">
        اتصال اینترنت برقرار نیست
      </h1>
      <p className="mb-6 text-sm leading-6 text-slate-500">
        لطفاً وضعیت اتصال اینترنت خود را بررسی کرده و دوباره تلاش کنید.
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1D4ED8] active:scale-[0.99]"
      >
        <RefreshCw className="h-4 w-4" />
        <span>تلاش مجدد</span>
      </button>
    </main>
  );
}
