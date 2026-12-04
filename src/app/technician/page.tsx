import { Clock, Wrench } from "lucide-react";
import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/LogoutButton";
import { ROLES, ROLE_LABELS } from "@/lib/constants";
import { getServerSession } from "@/lib/session";

export default async function TechnicianPage() {
  const session = await getServerSession();
  if (!session || session.role !== ROLES.TECHNICIAN) {
    redirect("/login");
  }

  return (
    <main className="min-h-dvh px-5 py-6">
      {/* Top Bar */}
      <header className="mb-8 flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
        <div>
          <h1 className="text-base font-bold text-slate-900">پنل تکنسین</h1>
          <p className="text-xs text-slate-500">
            {session.fullName} • {ROLE_LABELS.TECHNICIAN}
          </p>
        </div>
        <LogoutButton variant="icon" />
      </header>

      {/* Sprint 1 Placeholder Card */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-[#2563EB] ring-8 ring-blue-50/50">
          <Wrench className="h-8 w-8" />
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-[#1E3A8A]">
          <Clock className="h-3.5 w-3.5" />
          <span>نسخه اسپرینت ۱ (در حال توسعه)</span>
        </span>

        <h2 className="mt-4 text-lg font-bold text-slate-900">
          امکانات پنل تکنسین در اسپرینت ۲ ارائه می‌شود
        </h2>
        <p className="mt-2.5 text-xs leading-6 text-slate-600">
          در فاز فعلی (اسپرینت ۱)، زیرساخت احراز هویت، ثبت تیکت توسط ساکنان و
          مدیریت اولیه تیکت‌ها پیاده‌سازی شده است. قابلیت‌های ارجاع کار، مشاهده
          دستورکارهای فنی و ثبت گزارش تعمیر در اسپرینت ۲ به این بخش اضافه خواهد
          شد.
        </p>

        <div className="mt-6">
          <LogoutButton variant="button" />
        </div>
      </section>
    </main>
  );
}
