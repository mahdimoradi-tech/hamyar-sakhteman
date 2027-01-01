import { ChevronLeft, ClipboardList, Clock3, RefreshCw } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MobileShell } from "@/components/MobileShell";
import { NotificationCenter } from "@/components/NotificationCenter";
import { CategoryBadge } from "@/components/CategoryBadge";
import { getServerSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { formatPersianDateTime } from "@/lib/constants";
import { specialties, card, codeStyle } from "@/lib/repairs";

export default async function TechnicianPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const session = await getServerSession();
  if (session?.role !== "TECHNICIAN" || !session.isVerified) redirect("/login");
  const tech = await prisma.technician.findUnique({
    where: { userId: session.userId },
    include: {
      user: { select: { fullName: true } },
      workOrders: {
        orderBy: { assignedAt: "desc" },
        include: {
          report: { select: { confirmedAt: true } },
          ticket: { include: { unit: true } },
        },
      },
    },
  });
  const tab = (await searchParams).tab;
  const pending = tab === "pending",
    done = tab === "done";
  const orders = tech?.workOrders || [];
  const active = orders.filter((o) => !o.report);
  const waiting = orders.filter((o) => o.report && !o.report.confirmedAt);
  const finished = orders.filter((o) => o.report?.confirmedAt);
  const list = pending ? waiting : done ? finished : active;
  return (
    <MobileShell
      title="کارتابل تکنسین"
      subtitle={
        tech
          ? tech.user.fullName + " • " + specialties[tech.specialty]
          : session.fullName
      }
      showLogout
      headerExtra={
        <>
          <NotificationCenter role="TECHNICIAN" />
          <a
            href={
              "/technician?tab=" +
              (pending ? "pending" : done ? "done" : "active")
            }
            className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600"
            aria-label="تازه‌سازی"
          >
            <RefreshCw size={18} />
          </a>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ["active", "ارجاع‌شده", active],
              ["pending", "منتظر تأیید", waiting],
              ["done", "تکمیل‌شده", finished],
            ] as const
          ).map(([id, title, group]) => (
            <Link
              href={"/technician?tab=" + id}
              key={id}
              className={
                "rounded-2xl border px-1 py-3 text-center shadow-xs " +
                (list === group
                  ? "border-blue-500 bg-blue-50 text-blue-700"
                  : "border-slate-200 bg-white text-slate-600")
              }
            >
              <span className="block text-xl font-bold">
                {group.length.toLocaleString("fa-IR")}
              </span>
              <span className="text-xs font-medium">{title}</span>
            </Link>
          ))}
        </div>
        <h2 className="flex items-center gap-2 text-sm font-bold">
          <ClipboardList size={17} className="text-blue-600" />
          {done
            ? "سوابق تعمیر"
            : pending
              ? "گزارش‌های ارسال‌شده"
              : "تیکت‌های ارجاع‌شده به من"}
        </h2>
        {!list.length && (
          <p className={card + " text-center text-sm"}>
            تیکتی در این بخش وجود ندارد.
          </p>
        )}
        {list.map(({ ticket: t, note, assignedAt }) => (
          <Link
            key={t.id}
            href={"/technician/tickets/" + t.id}
            className={card + " block space-y-3"}
          >
            <div className="flex items-center justify-between">
              <span className={codeStyle} dir="ltr">
                {t.trackingCode}
              </span>
              <CategoryBadge category={t.category} />
            </div>
            <h3 className="text-sm font-bold">{t.title}</h3>
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>
                {t.unit.blockName} • واحد {t.unit.unitNumber}
              </span>
              <span className="flex items-center gap-1">
                <Clock3 size={13} />
                {formatPersianDateTime(assignedAt)}
              </span>
            </div>
            {note && (
              <p className="rounded-xl bg-slate-50 p-3 text-xs leading-6 text-slate-700">
                {note}
              </p>
            )}
            <div className="flex items-center justify-end gap-1 text-xs font-semibold text-blue-600">
              {!pending && !done ? "مشاهده و ثبت گزارش" : "مشاهده گزارش"}
              <ChevronLeft size={15} />
            </div>
          </Link>
        ))}
      </div>
    </MobileShell>
  );
}
