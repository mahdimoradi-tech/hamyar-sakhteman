"use client";

import {
  AlertCircle,
  Archive,
  BarChart3,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ClipboardList,
  Clock,
  Home,
  Loader2,
  Paperclip,
  Phone,
  RefreshCw,
  ShieldCheck,
  Truck,
  UserCheck,
  Wrench,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { BottomNav, type BottomNavItem } from "@/components/BottomNav";
import {
  CATEGORY_LIST,
  CATEGORY_META_MAP,
  CategoryBadge,
} from "@/components/CategoryBadge";
import { MobileShell } from "@/components/MobileShell";
import { NotificationCenter } from "@/components/NotificationCenter";
import { StatusBadge } from "@/components/StatusBadge";
import {
  TICKET_STATUSES,
  TICKET_STATUS_LABELS,
  formatPersianDateTime,
  type TicketCategory,
  type TicketStatus,
} from "@/lib/constants";

export interface ManagerTicketItem {
  id: number;
  trackingCode: string;
  title: string;
  category: string;
  description: string;
  status: string;
  createdAt: string;
  unit: {
    id: number;
    unitNumber: string;
    floor: number;
    blockName: string;
  };
  resident: {
    id: number;
    fullName: string;
    phoneNumber: string;
  };
  attachments: {
    id: number;
    fileUrl: string;
    fileType: string;
    uploadedAt: string;
  }[];
}

export interface ManagerUnitItem {
  id: number;
  unitNumber: string;
  floor: number;
  blockName: string;
  residentId: number;
  resident: {
    id: number;
    fullName: string;
    phoneNumber: string;
    isVerified: boolean;
    createdAt: string;
  };
  ticketCount: number;
}

export interface ManagerKpis {
  total: number;
  received: number;
  inReview: number;
  dispatched: number;
  resolved: number;
}

interface ManagerPortalProps {
  managerName: string;
  initialTickets: ManagerTicketItem[];
  initialKpis: ManagerKpis;
  initialCategoryCounts: Record<TicketCategory, number>;
  initialUnits: ManagerUnitItem[];
  initialTab?: "tickets" | "units" | "dashboard";
}

type ManagerTab = "tickets" | "units" | "dashboard" | "technicians" | "archive";
type StatusFilter = "ALL" | TicketStatus;

const STATUS_FILTER_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "ALL", label: "همه" },
  { value: TICKET_STATUSES.RECEIVED, label: TICKET_STATUS_LABELS.RECEIVED },
  { value: TICKET_STATUSES.IN_REVIEW, label: TICKET_STATUS_LABELS.IN_REVIEW },
  {
    value: TICKET_STATUSES.TECHNICIAN_DISPATCHED,
    label: TICKET_STATUS_LABELS.TECHNICIAN_DISPATCHED,
  },
  { value: TICKET_STATUSES.RESOLVED, label: TICKET_STATUS_LABELS.RESOLVED },
];

export function ManagerPortal({
  managerName,
  initialTickets,
  initialKpis,
  initialCategoryCounts,
  initialUnits,
  initialTab = "tickets",
}: ManagerPortalProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ManagerTab>(initialTab);
  const [tickets, setTickets] = useState<ManagerTicketItem[]>(initialTickets);
  const [kpis, setKpis] = useState<ManagerKpis>(initialKpis);
  const [categoryCounts, setCategoryCounts] = useState<
    Record<TicketCategory, number>
  >(initialCategoryCounts);
  const [units, setUnits] = useState<ManagerUnitItem[]>(initialUnits);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [verifyingUserId, setVerifyingUserId] = useState<number | null>(null);
  const [unitError, setUnitError] = useState<string | null>(null);
  const [unitSuccess, setUnitSuccess] = useState<string | null>(null);

  const pendingUnits = useMemo(
    () => units.filter((u) => !u.resident.isVerified),
    [units]
  );
  const verifiedUnits = useMemo(
    () => units.filter((u) => u.resident.isVerified),
    [units]
  );

  const filteredTickets = useMemo(() => {
    if (statusFilter === "ALL") return tickets;
    return tickets.filter((t) => t.status === statusFilter);
  }, [tickets, statusFilter]);

  const navItems: BottomNavItem<ManagerTab>[] = useMemo(
    () => [
      { id: "tickets", label: "تیکت‌ها", Icon: ClipboardList },
      {
        id: "units",
        label: "واحدها",
        Icon: Building2,
        badgeCount: pendingUnits.length > 0 ? pendingUnits.length : undefined,
      },
      { id: "technicians", label: "تکنسین‌ها", Icon: Wrench },
      { id: "archive", label: "بایگانی", Icon: Archive },
      { id: "dashboard", label: "داشبورد", Icon: BarChart3 },
    ],
    [pendingUnits.length]
  );

  async function refreshAll() {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      const [ticketsRes, unitsRes] = await Promise.all([
        fetch("/api/tickets", { cache: "no-store" }),
        fetch("/api/manager/units", { cache: "no-store" }),
      ]);

      if (ticketsRes.ok) {
        const ticketsData = await ticketsRes.json();
        if (Array.isArray(ticketsData.tickets)) {
          setTickets(ticketsData.tickets);
        }
        if (ticketsData.kpis) {
          setKpis(ticketsData.kpis);
        }
        if (ticketsData.categoryCounts) {
          setCategoryCounts(ticketsData.categoryCounts);
        }
      }

      if (unitsRes.ok) {
        const unitsData = await unitsRes.json();
        if (Array.isArray(unitsData.units)) {
          setUnits(
            unitsData.units.map(
              (u: {
                id: number;
                unitNumber: string;
                floor: number;
                blockName: string;
                residentId: number;
                resident: ManagerUnitItem["resident"];
                _count?: { tickets: number };
              }) => ({
                id: u.id,
                unitNumber: u.unitNumber,
                floor: u.floor,
                blockName: u.blockName,
                residentId: u.residentId,
                resident: u.resident,
                ticketCount: u._count?.tickets ?? 0,
              })
            )
          );
        }
      }
    } finally {
      setIsRefreshing(false);
    }
  }

  async function handleVerifyUnit(userId: number, fullName: string) {
    if (verifyingUserId !== null) return;
    setUnitError(null);
    setUnitSuccess(null);
    setVerifyingUserId(userId);

    try {
      const response = await fetch(`/api/manager/units/${userId}/verify`, {
        method: "PATCH",
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setUnitError(data.error ?? "تأیید واحد با خطا مواجه شد.");
        return;
      }

      setUnits((prev) =>
        prev.map((unit) =>
          unit.resident.id === userId
            ? {
                ...unit,
                resident: { ...unit.resident, isVerified: true },
              }
            : unit
        )
      );
      setUnitSuccess(`حساب و واحد ${fullName} با موفقیت تأیید شد.`);
    } catch {
      setUnitError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setVerifyingUserId(null);
    }
  }

  const headerTitle =
    activeTab === "tickets"
      ? "پنل مدیریت - لیست تیکت‌ها"
      : activeTab === "units"
        ? "پنل مدیریت - تأیید واحدها"
        : "پنل مدیریت - داشبورد";

  return (
    <MobileShell
      title={headerTitle}
      subtitle={<span>مدیر ساختمان: {managerName}</span>}
      showLogout
      headerExtra={
        <>
          <NotificationCenter role="MANAGER" />
          <button
            type="button"
            onClick={refreshAll}
            disabled={isRefreshing}
            aria-label="بروزرسانی اطلاعات"
            title="بروزرسانی"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-600 shadow-xs transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`}
            />
          </button>
        </>
      }
    >
      {activeTab === "tickets" && (
        <section className="space-y-4 pb-4">
          {/* KPI Summary: Total Banner + 2x2 Lifecycle Stages */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setStatusFilter("ALL")}
              className={`flex w-full items-center justify-between rounded-2xl border bg-white px-4 py-3 text-right shadow-sm transition-all ${
                statusFilter === "ALL"
                  ? "border-[#2563EB] ring-2 ring-blue-500/15"
                  : "border-slate-200/80 hover:border-slate-300"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                  <ClipboardList className="h-4 w-4" />
                </span>
                <span className="text-xs font-bold text-slate-700">
                  کل تیکت‌ها
                </span>
              </div>
              <p className="text-2xl font-extrabold text-slate-900">
                {kpis.total}
              </p>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setStatusFilter(TICKET_STATUSES.RECEIVED)}
                className={`rounded-2xl border bg-white p-3.5 text-right shadow-sm transition-all ${
                  statusFilter === TICKET_STATUSES.RECEIVED
                    ? "border-[#2563EB] ring-2 ring-blue-500/15"
                    : "border-slate-200/80 hover:border-slate-300"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">
                    {TICKET_STATUS_LABELS.RECEIVED}
                  </span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-[#2563EB]">
                    <Clock className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-extrabold text-[#2563EB]">
                  {kpis.received}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setStatusFilter(TICKET_STATUSES.IN_REVIEW)}
                className={`rounded-2xl border bg-white p-3.5 text-right shadow-sm transition-all ${
                  statusFilter === TICKET_STATUSES.IN_REVIEW
                    ? "border-amber-500 ring-2 ring-amber-500/15"
                    : "border-slate-200/80 hover:border-slate-300"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">
                    {TICKET_STATUS_LABELS.IN_REVIEW}
                  </span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                    <Wrench className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-extrabold text-amber-600">
                  {kpis.inReview}
                </p>
              </button>

              <button
                type="button"
                onClick={() =>
                  setStatusFilter(TICKET_STATUSES.TECHNICIAN_DISPATCHED)
                }
                className={`rounded-2xl border bg-white p-3.5 text-right shadow-sm transition-all ${
                  statusFilter === TICKET_STATUSES.TECHNICIAN_DISPATCHED
                    ? "border-indigo-500 ring-2 ring-indigo-500/15"
                    : "border-slate-200/80 hover:border-slate-300"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">
                    {TICKET_STATUS_LABELS.TECHNICIAN_DISPATCHED}
                  </span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                    <Truck className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-extrabold text-indigo-600">
                  {kpis.dispatched}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setStatusFilter(TICKET_STATUSES.RESOLVED)}
                className={`rounded-2xl border bg-white p-3.5 text-right shadow-sm transition-all ${
                  statusFilter === TICKET_STATUSES.RESOLVED
                    ? "border-emerald-500 ring-2 ring-emerald-500/15"
                    : "border-slate-200/80 hover:border-slate-300"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">
                    {TICKET_STATUS_LABELS.RESOLVED}
                  </span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                    <CheckCircle2 className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-extrabold text-emerald-600">
                  {kpis.resolved}
                </p>
              </button>
            </div>
          </div>

          {/* Status Filter Pills */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            {STATUS_FILTER_OPTIONS.map((option) => {
              const isSelected = statusFilter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setStatusFilter(option.value)}
                  className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    isSelected
                      ? "border-[#2563EB] bg-[#2563EB] text-white"
                      : "border-slate-200/80 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          {/* Ticket Cards */}
          {filteredTickets.length === 0 ? (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-8 text-center shadow-sm">
              <p className="text-sm font-bold text-slate-800">
                تیکتی در این وضعیت یافت نشد
              </p>
              <p className="mt-1 text-xs text-slate-500">
                فیلتر وضعیت را تغییر دهید تا سایر درخواست‌ها نمایش داده شوند.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredTickets.map((ticket) => (
                <Link
                  key={ticket.id}
                  href={`/manager/tickets/${ticket.id}`}
                  className="block rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-all hover:border-blue-300 active:scale-[0.99]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      dir="ltr"
                      className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-700"
                    >
                      {ticket.trackingCode}
                    </span>
                    <StatusBadge status={ticket.status} />
                  </div>

                  <h3 className="mt-2.5 text-sm font-bold text-slate-900">
                    {ticket.title}
                  </h3>

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1 rounded-md bg-slate-50 px-2 py-0.5 font-medium text-slate-700">
                      <Home className="h-3.5 w-3.5 text-slate-400" />
                      <span>واحد {ticket.unit.unitNumber}</span>
                    </span>
                    <span>•</span>
                    <span>{ticket.resident.fullName}</span>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                    <div className="flex items-center gap-2">
                      <CategoryBadge category={ticket.category} />
                      {ticket.attachments.length > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-[#2563EB]">
                          <Paperclip className="h-3 w-3" />
                          <span>پیوست</span>
                        </span>
                      )}
                    </div>

                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB]">
                      <span>مشاهده</span>
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === "units" && (
        <section className="space-y-4 pb-4">
          {unitError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{unitError}</span>
            </div>
          )}

          {unitSuccess && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs font-medium text-emerald-700"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{unitSuccess}</span>
            </div>
          )}

          {/* Pending Units */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                در انتظار تأیید
              </h2>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                {pendingUnits.length} واحد
              </span>
            </div>

            {pendingUnits.length === 0 ? (
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 text-center shadow-sm">
                <p className="text-xs font-semibold text-slate-600">
                  درخواست واحدی در انتظار تأیید نیست.
                </p>
              </div>
            ) : (
              pendingUnits.map((unit) => {
                const isVerifying = verifyingUserId === unit.resident.id;
                return (
                  <article
                    key={unit.id}
                    className="rounded-2xl border border-amber-200/80 bg-white p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {unit.resident.fullName}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {unit.blockName} • واحد {unit.unitNumber} • طبقه{" "}
                          {unit.floor}
                        </p>
                      </div>
                      <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                        در انتظار تأیید
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <a
                        href={`tel:${unit.resident.phoneNumber}`}
                        dir="ltr"
                        className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-slate-700 hover:text-[#2563EB]"
                      >
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        <span>{unit.resident.phoneNumber}</span>
                      </a>

                      <button
                        type="button"
                        disabled={isVerifying}
                        onClick={() =>
                          handleVerifyUnit(
                            unit.resident.id,
                            unit.resident.fullName
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700 disabled:opacity-60"
                      >
                        {isVerifying ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>در حال تأیید...</span>
                          </>
                        ) : (
                          <>
                            <UserCheck className="h-3.5 w-3.5" />
                            <span>تأیید واحد</span>
                          </>
                        )}
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>

          {/* Verified Units */}
          <div className="space-y-2.5 pt-2">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">تأییدشده</h2>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                {verifiedUnits.length} واحد
              </span>
            </div>

            {verifiedUnits.map((unit) => (
              <article
                key={unit.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {unit.resident.fullName}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {unit.blockName} • واحد {unit.unitNumber} • طبقه{" "}
                      {unit.floor}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>تأییدشده</span>
                  </span>
                </div>

                <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500">
                  <a
                    href={`tel:${unit.resident.phoneNumber}`}
                    dir="ltr"
                    className="inline-flex items-center gap-1.5 font-mono font-medium text-slate-700 hover:text-[#2563EB]"
                  >
                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                    <span>{unit.resident.phoneNumber}</span>
                  </a>
                  <span>{unit.ticketCount} تیکت ثبت‌شده</span>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {activeTab === "dashboard" && (
        <section className="space-y-4 pb-4">
          {/* Units Verification Summary */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900">
              وضعیت احراز هویت واحدها
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              مجموع {units.length} واحد ثبت‌شده در سامانه
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/70 p-3.5">
                <span className="text-xs font-semibold text-emerald-800">
                  واحدهای تأییدشده
                </span>
                <p className="mt-1.5 text-2xl font-extrabold text-emerald-700">
                  {verifiedUnits.length}
                </p>
              </div>
              <div className="rounded-xl border border-amber-200/70 bg-amber-50/70 p-3.5">
                <span className="text-xs font-semibold text-amber-800">
                  در انتظار تأیید
                </span>
                <p className="mt-1.5 text-2xl font-extrabold text-amber-700">
                  {pendingUnits.length}
                </p>
              </div>
            </div>

            {units.length > 0 && (
              <div className="mt-3.5">
                <div className="mb-1 flex justify-between text-[11px] font-medium text-slate-500">
                  <span>نرخ تأیید واحدها</span>
                  <span>
                    {Math.round((verifiedUnits.length / units.length) * 100)}٪
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{
                      width: `${Math.round(
                        (verifiedUnits.length / units.length) * 100
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Category Counts */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900">
              تفکیک تیکت‌ها بر اساس دسته‌بندی
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              آمار کل درخواست‌های ثبت‌شده ({kpis.total} تیکت)
            </p>

            <div className="mt-4 space-y-3">
              {CATEGORY_LIST.map(({ value, label, Icon }) => {
                const count = categoryCounts[value] ?? 0;
                const percent =
                  kpis.total > 0 ? Math.round((count / kpis.total) * 100) : 0;
                const meta = CATEGORY_META_MAP[value];

                return (
                  <div key={value} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-2 font-semibold text-slate-800">
                        <span
                          className={`flex h-7 w-7 items-center justify-center rounded-lg ${meta.bgClass} ${meta.textClass}`}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span>{label}</span>
                      </span>
                      <span className="font-bold text-slate-900">
                        {count} تیکت ({percent}٪)
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-[#2563EB] transition-all"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recent Activity Snapshot */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900">
              آخرین تیکت ثبت‌شده
            </h2>
            {tickets[0] ? (
              <Link
                href={`/manager/tickets/${tickets[0].id}`}
                className="mt-3 flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 hover:border-blue-300"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-slate-900">
                    {tickets[0].title}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    واحد {tickets[0].unit.unitNumber} •{" "}
                    {formatPersianDateTime(tickets[0].createdAt)}
                  </p>
                </div>
                <StatusBadge status={tickets[0].status} />
              </Link>
            ) : (
              <p className="mt-2 text-xs text-slate-500">
                هنوز تیکتی ثبت نشده است.
              </p>
            )}
          </div>
        </section>
      )}

      <BottomNav
        items={navItems}
        activeId={activeTab}
        onSelect={(tab) => {
          if (tab === "archive" || tab === "technicians") return router.push("/manager/" + tab);
          setActiveTab(tab);
        }}
      />
    </MobileShell>
  );
}
