import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Pencil, Phone, Plus, Wrench } from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
import { TechForm } from "@/components/RepairForms";
import { getServerSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { card, primary, specialties } from "@/lib/repairs";

export default async function Technicians({
  searchParams,
}: {
  searchParams: Promise<{ new?: string; edit?: string }>;
}) {
  const session = await getServerSession();
  if (session?.role !== "MANAGER") redirect("/login");
  const query = await searchParams;
  const crew = await prisma.technician.findMany({
    orderBy: { userId: "desc" },
    select: {
      userId: true,
      specialty: true,
      user: { select: { fullName: true, phoneNumber: true } },
      _count: {
        select: {
          workOrders: { where: { ticket: { status: { not: "RESOLVED" } } } },
        },
      },
    },
  });
  if (query.new || query.edit) {
    const tech = crew.find((t) => t.userId === Number(query.edit));
    if (query.edit && !tech) notFound();
    return (
      <MobileShell
        title={tech ? "ویرایش تکنسین" : "افزودن تکنسین"}
        subtitle="مدیریت تکنسین‌ها"
        backHref="/manager/technicians"
        showLogout
      >
        <TechForm tech={tech} />
      </MobileShell>
    );
  }
  return (
    <MobileShell
      title="مدیریت تکنسین‌ها"
      subtitle={"مدیر ساختمان: " + session.fullName}
      backHref="/manager"
      showLogout
    >
      <div className="space-y-3">
        <Link className={primary} href="/manager/technicians?new=1">
          <Plus size={18} />
          افزودن تکنسین
        </Link>
        <div className="flex justify-between px-1 pt-1 text-xs font-semibold text-slate-500">
          <span>تکنسین‌های ساختمان</span>
          <span>{crew.length.toLocaleString("fa-IR")} نفر</span>
        </div>
        {crew.map((t) => (
          <section key={t.userId} className={card}>
            <div className="flex items-center gap-3">
              <span className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
                <Wrench size={19} />
              </span>
              <div className="flex-1">
                <h2 className="text-sm font-bold">{t.user.fullName}</h2>
                <p className="mt-1 text-xs text-slate-500">
                  {specialties[t.specialty]}
                </p>
              </div>
              <Link
                href={"/manager/technicians?edit=" + t.userId}
                className="flex items-center gap-1.5 text-xs font-semibold text-blue-600"
              >
                <Pencil size={14} />
                ویرایش
              </Link>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
              <a
                href={"tel:" + t.user.phoneNumber}
                className="flex items-center gap-1.5 font-mono text-slate-600"
              >
                <Phone size={14} />
                {t.user.phoneNumber}
              </a>
              <span className="rounded-lg bg-slate-50 px-2 py-1 font-medium text-slate-600">
                {t._count.workOrders.toLocaleString("fa-IR")} تیکت باز
              </span>
            </div>
          </section>
        ))}
      </div>
    </MobileShell>
  );
}
