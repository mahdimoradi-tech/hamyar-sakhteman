import { Building2 } from "lucide-react";

export default function HomePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#2563EB] text-white shadow-md">
        <Building2 className="h-9 w-9" />
      </div>
      <h1 className="mb-2 text-2xl font-bold text-slate-900">همیار ساختمان</h1>
      <p className="text-sm text-slate-600">
        سامانه مدیریت یکپارچه خدمات فنی و نگهداری مجتمع‌های مسکونی
      </p>
    </main>
  );
}
