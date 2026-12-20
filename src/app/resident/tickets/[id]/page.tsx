import {
  ArrowRight,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileImage,
  Film,
  MessageSquareText,
  ShieldAlert,
} from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CategoryBadge } from "@/components/CategoryBadge";
import { MobileShell } from "@/components/MobileShell";
import { StatusBadge } from "@/components/StatusBadge";
import {
  ROLES,
  TICKET_STATUS_LABELS,
  TICKET_STATUS_ORDER,
  TICKET_STATUSES,
  formatPersianDateTime,
  type TicketStatus,
} from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "@/lib/session";

interface ResidentTicketTrackingPageProps {
  params: Promise<{ id: string }>;
}

const STAGE_DESCRIPTIONS: Record<TicketStatus, string> = {
  RECEIVED: "درخواست خرابی در سامانه ثبت شده است.",
  IN_REVIEW: "درخواست توسط مدیر ساختمان در حال بررسی است.",
  TECHNICIAN_DISPATCHED: "تکنسین مربوطه برای رسیدگی اعزام شده است.",
  RESOLVED: "مشکل برطرف شده و پرونده تیکت بسته شده است.",
};

function normalizeTicketStatus(status: string): TicketStatus {
  return status in TICKET_STATUSES
    ? (status as TicketStatus)
    : TICKET_STATUSES.RECEIVED;
}

export default async function ResidentTicketTrackingPage({
  params,
}: ResidentTicketTrackingPageProps) {
  const session = await getServerSession();
  if (!session || session.role !== ROLES.RESIDENT || !session.isVerified) {
    redirect("/login");
  }

  const { id } = await params;
  const ticketId = Number(id);
  if (!Number.isInteger(ticketId) || ticketId <= 0) {
    notFound();
  }

  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    select: {
      id: true,
      trackingCode: true,
      title: true,
      category: true,
      description: true,
      status: true,
      residentId: true,
      createdAt: true,
      updatedAt: true,
      unit: {
        select: {
          unitNumber: true,
          floor: true,
          blockName: true,
        },
      },
      attachments: {
        select: {
          id: true,
          fileUrl: true,
          fileType: true,
          uploadedAt: true,
        },
      },
      statusLogs: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          fromStatus: true,
          toStatus: true,
          note: true,
          createdAt: true,
          changedBy: {
            select: {
              id: true,
              fullName: true,
              role: true,
            },
          },
        },
      },
    },
  });

  if (!ticket) {
    notFound();
  }

  if (ticket.residentId !== session.userId) {
    return (
      <MobileShell
        title="پیگیری وضعیت تیکت"
        backHref="/resident?tab=tickets"
        backLabel="بازگشت به تیکت‌های من"
        showLogout
      >
        <section className="rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h2 className="text-sm font-bold text-slate-900">
            شما مجاز به مشاهده این تیکت نیستید
          </h2>
          <p className="mt-1.5 text-xs leading-6 text-slate-500">
            برای حفظ حریم خصوصی ساکنان، هر کاربر فقط می‌تواند تیکت‌های ثبت‌شده
            توسط واحد خود را پیگیری کند.
          </p>
          <Link
            href="/resident?tab=tickets"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
          >
            <ArrowRight className="h-4 w-4" />
            <span>بازگشت به تیکت‌های من</span>
          </Link>
        </section>
      </MobileShell>
    );
  }

  const currentStatus = normalizeTicketStatus(ticket.status);
  const currentStageIndex = TICKET_STATUS_ORDER.indexOf(currentStatus);

  // Group status logs per target stage in chronological order
  const logsByStage = new Map<TicketStatus, typeof ticket.statusLogs>();
  for (const log of ticket.statusLogs) {
    const stageKey = normalizeTicketStatus(log.toStatus);
    const existing = logsByStage.get(stageKey) ?? [];
    existing.push(log);
    logsByStage.set(stageKey, existing);
  }

  return (
    <MobileShell
      title="پیگیری وضعیت تیکت"
      subtitle={
        <span dir="ltr" className="font-mono font-semibold text-slate-600">
          {ticket.trackingCode}
        </span>
      }
      backHref="/resident?tab=tickets"
      backLabel="بازگشت به تیکت‌های من"
      showLogout
    >
      <div className="space-y-4 pb-4">
        {/* Visual 4-Step Vertical Timeline Card */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">مراحل رسیدگی</h2>
              <p className="mt-0.5 text-[11px] text-slate-500">
                آخرین به‌روزرسانی: {formatPersianDateTime(ticket.updatedAt)}
              </p>
            </div>
            <StatusBadge status={currentStatus} />
          </div>

          <ol className="relative space-y-0">
            {TICKET_STATUS_ORDER.map((stage, index) => {
              const stageLogs = logsByStage.get(stage) ?? [];
              const latestStageLog = stageLogs[stageLogs.length - 1];
              const isResolvedFinal =
                stage === TICKET_STATUSES.RESOLVED &&
                currentStatus === TICKET_STATUSES.RESOLVED;
              const isCompleted = index < currentStageIndex || isResolvedFinal;
              const isActive =
                index === currentStageIndex &&
                currentStatus !== TICKET_STATUSES.RESOLVED;
              const isLast = index === TICKET_STATUS_ORDER.length - 1;

              const connectorCompleted = index < currentStageIndex;
              const displayDate =
                latestStageLog?.createdAt ??
                (stage === TICKET_STATUSES.RECEIVED &&
                (isCompleted || isActive)
                  ? ticket.createdAt
                  : null);

              const noteEntries = stageLogs.filter(
                (log) => log.note && log.note.trim().length > 0
              );

              return (
                <li
                  key={stage}
                  className={`relative flex gap-3.5 ${isLast ? "" : "pb-5"}`}
                >
                  {/* Vertical connecting line */}
                  {!isLast && (
                    <span
                      aria-hidden="true"
                      className={`absolute top-8 bottom-0 right-[13px] w-0.5 ${
                        connectorCompleted ? "bg-emerald-500" : "bg-slate-200"
                      }`}
                    />
                  )}

                  {/* Step indicator circle */}
                  <div className="relative z-10 shrink-0">
                    {isCompleted ? (
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xs">
                        <Check className="h-4 w-4 stroke-[2.5]" />
                      </span>
                    ) : isActive ? (
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#2563EB] text-white shadow-sm ring-4 ring-blue-100">
                        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-white" />
                      </span>
                    ) : (
                      <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-400">
                        {index + 1}
                      </span>
                    )}
                  </div>

                  {/* Step content */}
                  <div className="min-w-0 flex-1 pt-0.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3
                        className={`text-sm font-bold ${
                          isActive
                            ? "text-[#1E3A8A]"
                            : isCompleted
                              ? "text-slate-900"
                              : "text-slate-400"
                        }`}
                      >
                        {TICKET_STATUS_LABELS[stage]}
                      </h3>

                      {isActive && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold text-[#2563EB]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB]" />
                          <span>مرحله فعلی</span>
                        </span>
                      )}

                      {isResolvedFinal && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>تکمیل‌شده</span>
                        </span>
                      )}
                    </div>

                    <p
                      className={`mt-1 text-xs leading-5 ${
                        isActive || isCompleted
                          ? "text-slate-600"
                          : "text-slate-400"
                      }`}
                    >
                      {STAGE_DESCRIPTIONS[stage]}
                    </p>

                    {displayDate && (isCompleted || isActive) && (
                      <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                        <Clock className="h-3 w-3 text-slate-400" />
                        <span>{formatPersianDateTime(displayDate)}</span>
                      </p>
                    )}

                    {noteEntries.length > 0 && (
                      <div className="mt-2 space-y-1.5">
                        {noteEntries.map((log) => (
                          <div
                            key={log.id}
                            className={`rounded-xl border px-3 py-2 text-xs leading-5 ${
                              isActive
                                ? "border-blue-100 bg-blue-50/70 text-[#1E3A8A]"
                                : "border-slate-200/80 bg-slate-50/90 text-slate-700"
                            }`}
                          >
                            <div className="flex items-start gap-1.5">
                              <MessageSquareText
                                className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                                  isActive ? "text-[#2563EB]" : "text-slate-500"
                                }`}
                              />
                              <div className="min-w-0 flex-1">
                                <p className="whitespace-pre-line">{log.note}</p>
                                <p className="mt-1 text-[10px] text-slate-500">
                                  {log.changedBy.fullName} •{" "}
                                  {formatPersianDateTime(log.createdAt)}
                                </p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        {/* Ticket Summary Card */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">خلاصه تیکت</h2>
            <span
              dir="ltr"
              className="rounded-lg bg-blue-50 px-2.5 py-1 font-mono text-xs font-bold text-[#1E3A8A]"
            >
              {ticket.trackingCode}
            </span>
          </div>

          <h3 className="mt-3 text-base font-bold text-slate-900">
            {ticket.title}
          </h3>

          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <CategoryBadge category={ticket.category} />
            <span className="inline-flex items-center gap-1 rounded-md bg-slate-50 px-2 py-0.5 font-medium text-slate-700">
              <Building2 className="h-3.5 w-3.5 text-slate-400" />
              <span>
                {ticket.unit.blockName} • واحد {ticket.unit.unitNumber}
              </span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <span>{formatPersianDateTime(ticket.createdAt)}</span>
            </span>
          </div>

          <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
            <h4 className="mb-1 text-xs font-semibold text-slate-500">
              شرح مشکل
            </h4>
            <p className="whitespace-pre-line text-sm leading-6 text-slate-800">
              {ticket.description}
            </p>
          </div>

          {ticket.attachments.length > 0 && (
            <div className="mt-4 space-y-2.5">
              <h4 className="text-xs font-semibold text-slate-500">
                فایل‌های پیوست
              </h4>
              {ticket.attachments.map((attachment) => (
                <div
                  key={attachment.id}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                >
                  {attachment.fileType === "VIDEO" ? (
                    <video
                      src={attachment.fileUrl}
                      controls
                      playsInline
                      preload="metadata"
                      className="max-h-72 w-full bg-black"
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={attachment.fileUrl}
                      alt={ticket.title}
                      className="max-h-72 w-full bg-slate-100 object-contain"
                    />
                  )}

                  <div className="flex items-center justify-between border-t border-slate-200/80 bg-white px-3 py-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                      {attachment.fileType === "VIDEO" ? (
                        <Film className="h-3.5 w-3.5 text-[#2563EB]" />
                      ) : (
                        <FileImage className="h-3.5 w-3.5 text-[#2563EB]" />
                      )}
                      <span>
                        {attachment.fileType === "VIDEO"
                          ? "ویدئوی پیوست"
                          : "تصویر پیوست"}
                      </span>
                    </span>

                    <a
                      href={attachment.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:underline"
                    >
                      <span>نمایش کامل</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <Link
          href="/resident?tab=tickets"
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-3.5 text-sm font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
        >
          <ArrowRight className="h-4 w-4" />
          <span>بازگشت به تیکت‌های من</span>
        </Link>
      </div>
    </MobileShell>
  );
}
