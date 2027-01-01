"use client";

import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  History,
  Loader2,
  MessageSquareText,
  Save,
  User,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { StatusBadge } from "@/components/StatusBadge";
import {
  ROLE_LABELS,
  TICKET_STATUS_BADGE_STYLES,
  TICKET_STATUS_LABELS,
  TICKET_STATUS_ORDER,
  TICKET_STATUSES,
  formatPersianDateTime,
  type TicketStatus,
  type UserRole,
} from "@/lib/constants";

export interface TicketStatusLogItem {
  id: number;
  fromStatus: string | null;
  toStatus: string;
  note: string | null;
  createdAt: string;
  changedBy: {
    id: number;
    fullName: string;
    role: string;
  };
}

interface ManagerTicketStatusPanelProps {
  ticketId: number;
  initialStatus: string;
  initialStatusLogs: TicketStatusLogItem[];
}

function normalizeStatus(value: string): TicketStatus {
  return value in TICKET_STATUSES
    ? (value as TicketStatus)
    : TICKET_STATUSES.RECEIVED;
}

function getRoleLabel(role: string): string {
  return role in ROLE_LABELS ? ROLE_LABELS[role as UserRole] : role;
}

export function ManagerTicketStatusPanel({
  ticketId,
  initialStatus,
  initialStatusLogs,
}: ManagerTicketStatusPanelProps) {
  const router = useRouter();
  const [currentStatus, setCurrentStatus] = useState<TicketStatus>(
    normalizeStatus(initialStatus),
  );
  const [selectedStatus, setSelectedStatus] = useState<TicketStatus>(
    normalizeStatus(initialStatus),
  );
  const [note, setNote] = useState("");
  const [statusLogs, setStatusLogs] =
    useState<TicketStatusLogItem[]>(initialStatusLogs);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => {
      setToastMessage(null);
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;

    setError(null);
    setToastMessage(null);

    const trimmedNote = note.trim();
    if (selectedStatus === currentStatus && trimmedNote.length === 0) {
      setError(
        "وضعیت انتخاب‌شده با وضعیت فعلی یکسان است. در صورت نیاز یادداشتی وارد کنید.",
      );
      return;
    }

    setIsSaving(true);
    try {
      const response = await fetch(`/api/tickets/${ticketId}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status: selectedStatus,
          note: trimmedNote.length > 0 ? trimmedNote : undefined,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error ?? "به‌روزرسانی وضعیت تیکت با خطا مواجه شد.");
        return;
      }

      if (data.ticket?.status) {
        const updated = normalizeStatus(data.ticket.status);
        setCurrentStatus(updated);
        setSelectedStatus(updated);
      }

      if (Array.isArray(data.statusLogs)) {
        setStatusLogs(data.statusLogs);
      }

      setNote("");
      setToastMessage("وضعیت تیکت به‌روزرسانی شد و اعلان به ساکن ارسال گردید");
      router.refresh();
    } catch {
      setError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-x-0 top-4 z-50 mx-auto max-w-md px-4"
        >
          <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-600 px-4 py-3 text-xs font-semibold text-white shadow-lg">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="leading-5">{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Status Update Card */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              به‌روزرسانی وضعیت تیکت
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {currentStatus === "RECEIVED"
                ? "برای ارجاع، ابتدا «در حال بررسی» را ذخیره کنید."
                : currentStatus === "IN_REVIEW"
                  ? "برای اعزام، از دکمه ارجاع به تکنسین استفاده کنید."
                  : currentStatus === "RESOLVED"
                    ? "رسیدگی به این تیکت تکمیل شده است."
                    : "تیکت پس از تأیید گزارش تعمیر بسته می‌شود."}
            </p>
          </div>
          <StatusBadge status={currentStatus} />
        </div>

        {error && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            {TICKET_STATUS_ORDER.map((statusKey, index) => {
              const isSelected = selectedStatus === statusKey;
              const isCurrent = currentStatus === statusKey;
              const styles = TICKET_STATUS_BADGE_STYLES[statusKey];

              return (
                <button
                  key={statusKey}
                  disabled={
                    !isCurrent &&
                    (statusKey === "TECHNICIAN_DISPATCHED" ||
                      statusKey === "RESOLVED" ||
                      currentStatus === "TECHNICIAN_DISPATCHED" ||
                      currentStatus === "RESOLVED")
                  }
                  type="button"
                  onClick={() => {
                    setError(null);
                    setSelectedStatus(statusKey);
                  }}
                  aria-pressed={isSelected}
                  className={`flex flex-col items-start gap-1.5 rounded-xl border p-3 disabled:opacity-50 text-right transition-all ${
                    isSelected
                      ? `${styles.soft} border-current ring-2 ring-blue-500/15`
                      : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:bg-white"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1.5">
                    <span
                      className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                        isSelected
                          ? styles.solid
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {isSelected ? <Check className="h-3 w-3" /> : index + 1}
                    </span>
                    {isCurrent && (
                      <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        فعلی
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-bold">
                    {TICKET_STATUS_LABELS[statusKey]}
                  </span>
                </button>
              );
            })}
          </div>

          <div>
            <label
              htmlFor="manager-status-note"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              یادداشت مدیر{" "}
              <span className="font-normal text-slate-400">(اختیاری)</span>
            </label>
            <textarea
              id="manager-status-note"
              name="note"
              rows={3}
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="مثلاً: تکنسین آسانسور برای ساعت ۱۵ هماهنگ شد..."
              className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm leading-6 text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] py-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1D4ED8] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>در حال ذخیره و ارسال اعلان...</span>
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                <span>ذخیره و ارسال اعلان به ساکن</span>
              </>
            )}
          </button>
        </form>
      </section>

      {/* Status History Card */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
            <History className="h-4 w-4 text-[#2563EB]" />
            <span>تاریخچه تغییرات وضعیت</span>
          </h3>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
            {statusLogs.length} مورد
          </span>
        </div>

        {statusLogs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-center text-xs text-slate-500">
            هنوز تغییری در وضعیت این تیکت ثبت نشده است.
          </div>
        ) : (
          <div className="space-y-3">
            {statusLogs.map((log, idx) => {
              const fromLabel = log.fromStatus
                ? TICKET_STATUS_LABELS[normalizeStatus(log.fromStatus)]
                : null;
              const toLabel =
                TICKET_STATUS_LABELS[normalizeStatus(log.toStatus)];
              const dotStyle =
                TICKET_STATUS_BADGE_STYLES[normalizeStatus(log.toStatus)].dot;
              const isLast = idx === statusLogs.length - 1;

              return (
                <div key={log.id} className="relative flex gap-3">
                  <div className="flex flex-col items-center">
                    <span
                      className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ring-4 ring-slate-100 ${dotStyle}`}
                    />
                    {!isLast && (
                      <span className="mt-1 w-0.5 flex-1 bg-slate-200" />
                    )}
                  </div>

                  <div
                    className={`min-w-0 flex-1 rounded-xl border border-slate-100 bg-slate-50/70 p-3 ${
                      isLast ? "" : "mb-1"
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-slate-900">
                      {fromLabel ? (
                        <>
                          <span className="text-slate-500">{fromLabel}</span>
                          <ArrowLeft className="h-3.5 w-3.5 text-slate-400" />
                          <span>{toLabel}</span>
                        </>
                      ) : (
                        <span>ثبت اولیه ({toLabel})</span>
                      )}
                    </div>

                    {log.note && (
                      <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-white px-2.5 py-2 text-xs leading-5 text-slate-700 ring-1 ring-slate-200/70">
                        <MessageSquareText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                        <span>{log.note}</span>
                      </p>
                    )}

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <User className="h-3 w-3 text-slate-400" />
                        <span>
                          {log.changedBy.fullName} (
                          {getRoleLabel(log.changedBy.role)})
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3 text-slate-400" />
                        <span>{formatPersianDateTime(log.createdAt)}</span>
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
