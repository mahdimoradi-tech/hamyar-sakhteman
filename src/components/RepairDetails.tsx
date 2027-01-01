import {
  CheckCircle2,
  Clock3,
  ClipboardList,
  UserRound,
  Wrench,
} from "lucide-react";
import type { RepairReport, Ticket } from "@prisma/client";
import { CategoryBadge } from "./CategoryBadge";
import { StatusBadge } from "./StatusBadge";
import { ConfirmButton } from "./RepairForms";
import { formatPersianDateTime } from "@/lib/constants";
import { amount, card, codeStyle } from "@/lib/repairs";

export function RequestInfo({
  ticket,
  note,
}: {
  ticket: Ticket & { unit: { unitNumber: string } };
  note?: string | null;
}) {
  return (
    <section className={card}>
      <div className="flex items-center justify-between">
        <span className={codeStyle} dir="ltr">
          {ticket.trackingCode}
        </span>
        <StatusBadge status={ticket.status} />
      </div>
      <h2 className="my-3 text-base font-bold">{ticket.title}</h2>
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <CategoryBadge category={ticket.category} />
        واحد {ticket.unit.unitNumber}
      </div>
      <p className="mt-3 text-sm leading-6 text-slate-700">
        {ticket.description}
      </p>
      {note && (
        <p className="mt-3 rounded-xl bg-blue-50 p-3 text-xs leading-6 text-blue-900">
          یادداشت مدیر • {note}
        </p>
      )}
    </section>
  );
}

export function RepairDetails({
  name,
  assignedAt,
  report,
  manager = false,
}: {
  name: string;
  assignedAt: Date;
  report: RepairReport | null;
  manager?: boolean;
}) {
  return (
    <section className={card + " space-y-3.5"}>
      <div className="flex items-center justify-between gap-1">
        <h2 className="flex items-center gap-1.5 text-sm font-bold">
          <ClipboardList size={17} className="text-blue-600" />
          {report ? "گزارش تعمیر" : "ارجاع تیکت"}
        </h2>
        {report?.confirmedAt ? (
          <span className="flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-xs text-emerald-700">
            <CheckCircle2 size={14} />
            تأیید شده
          </span>
        ) : (
          <span className="flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-xs text-amber-800">
            <Clock3 size={14} />
            {report ? "در انتظار تأیید مدیر" : "در انتظار گزارش"}
          </span>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="flex items-center gap-1.5 font-semibold">
          <UserRound size={15} className="text-slate-400" />
          {name}
        </span>
        <span className="text-slate-500">
          {formatPersianDateTime(report?.submittedAt || assignedAt)}
        </span>
      </div>
      {report && (
        <>
          <div className="space-y-1 rounded-xl bg-slate-50 p-3.5">
            <h3 className="text-xs font-semibold text-slate-500">
              اقدامات انجام‌شده
            </h3>
            <p className="whitespace-pre-line text-sm leading-6">
              {report.actions}
            </p>
          </div>
          <div>
            <h3 className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-500">
              <Wrench size={14} />
              قطعات مصرفی
            </h3>
            <p className="whitespace-pre-line text-sm leading-6">
              {report.parts}
            </p>
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-sm font-bold">
            <span>هزینه نهایی</span>
            <span className="text-blue-700">{amount(report.costToman)}</span>
          </div>
          {manager && !report.confirmedAt && (
            <ConfirmButton id={report.ticketId} />
          )}
          {report.confirmedAt && (
            <div className="flex items-center justify-between rounded-lg bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
              <span>تأیید مدیر ساختمان</span>
              {formatPersianDateTime(report.confirmedAt)}
            </div>
          )}
        </>
      )}
    </section>
  );
}
