import Link from "next/link";
import { redirect } from "next/navigation";
import { Archive, ChevronLeft, Search, UserRound } from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
import { CategoryBadge } from "@/components/CategoryBadge";
import {
  TICKET_CATEGORY_LABELS,
  formatPersianDateTime,
  normalizeDigits,
} from "@/lib/constants";
import { getServerSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { amount, card, codeStyle, inputStyle } from "@/lib/repairs";

export default async function ArchivePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const session = await getServerSession();
  if (session?.role !== "MANAGER") redirect("/login");
  const params = await searchParams;
  const q =
    typeof params.q === "string"
      ? normalizeDigits(params.q.trim()).slice(0, 100)
      : "";
  const category = Object.keys(TICKET_CATEGORY_LABELS).find(
    (k) => k === params.category,
  );
  const tickets = await prisma.ticket.findMany({
    where: {
      status: "RESOLVED",
      category,
      ...(q
        ? {
            OR: [
              { title: { contains: q } },
              { trackingCode: { contains: q } },
              { unit: { unitNumber: { contains: q } } },
              { workOrder: { report: { actions: { contains: q } } } },
              { workOrder: { report: { parts: { contains: q } } } },
              {
                workOrder: {
                  technician: { user: { fullName: { contains: q } } },
                },
              },
            ],
          }
        : {}),
    },
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    include: {
      unit: true,
      workOrder: {
        include: {
          report: true,
          technician: { select: { user: { select: { fullName: true } } } },
        },
      },
    },
  });
  return (
    <MobileShell
      title="بایگانی سوابق تعمیرات"
      subtitle={"مدیر ساختمان: " + session.fullName}
      backHref="/manager"
      showLogout
    >
      <div className="space-y-4">
        <form action="/manager/archive" className={card + " space-y-3"}>
          <label className="block text-xs font-semibold text-slate-600">
            جست‌وجو در تیکت‌های بسته‌شده
            <input
              name="q"
              className={inputStyle}
              placeholder="کد رهگیری، عنوان، واحد یا نام تکنسین"
              maxLength={100}
              defaultValue={q}
            />
          </label>
          <div className="flex gap-2">
            <select
              aria-label="بخش ساختمان"
              name="category"
              defaultValue={category || ""}
              className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">همه بخش‌ها</option>
              {Object.entries(TICKET_CATEGORY_LABELS).map(([key, title]) => (
                <option value={key} key={key}>
                  {title}
                </option>
              ))}
            </select>
            <button className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-3 text-sm font-medium text-white">
              <Search size={17} />
              جست‌وجو
            </button>
          </div>
        </form>
        <h2 className="flex items-center gap-2 text-sm font-bold">
          <Archive size={17} className="text-blue-600" />
          سوابق تعمیرات
          <span className="mr-auto rounded-lg bg-slate-100 px-2 py-1 text-xs font-normal text-slate-600">
            {tickets.length.toLocaleString("fa-IR")} مورد
          </span>
        </h2>
        {!tickets.length && (
          <p className={card + " text-center text-sm"}>
            سابقه‌ای با این مشخصات پیدا نشد.
          </p>
        )}
        {tickets.map((t) => {
          const r = t.workOrder?.report;
          return (
            <Link
              key={t.id}
              href={"/manager/tickets/" + t.id + "?from=archive"}
              className={card + " block space-y-3"}
            >
              <div className="flex items-center justify-between">
                <span dir="ltr" className={codeStyle}>
                  {t.trackingCode}
                </span>
                <CategoryBadge category={t.category} />
              </div>
              <h3 className="text-sm font-bold">{t.title}</h3>
              <p className="flex items-center gap-1.5 text-xs text-slate-500">
                <UserRound size={14} />
                {t.workOrder?.technician.user.fullName || "سابقه قبلی"} • واحد{" "}
                {t.unit.unitNumber}
                <span className="mr-auto">
                  {formatPersianDateTime(r?.confirmedAt ?? t.updatedAt)}
                </span>
              </p>
              {r && (
                <p className="line-clamp-2 text-xs leading-6 text-slate-700">
                  {r.actions}
                </p>
              )}
              <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-semibold">
                <span>{r ? amount(r.costToman) : "بدون گزارش هزینه"}</span>
                <span className="flex items-center gap-1 text-blue-600">
                  مشاهده پرونده
                  <ChevronLeft size={14} />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </MobileShell>
  );
}
