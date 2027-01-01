import { RepairDetails } from "@/components/RepairDetails";
import { primary } from "@/lib/repairs";
import { UserRoundPlus } from "lucide-react";
import {
  ArrowRight,
  Building2,
  Calendar,
  ExternalLink,
  FileImage,
  Film,
  Phone,
  User,
} from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CategoryBadge } from "@/components/CategoryBadge";
import { ManagerTicketStatusPanel } from "@/components/ManagerTicketStatusPanel";
import { MobileShell } from "@/components/MobileShell";
import { StatusBadge } from "@/components/StatusBadge";
import { ROLES, formatPersianDateTime } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "@/lib/session";

interface ManagerTicketDetailPageProps {
  searchParams: Promise<{ from?: string }>;
  params: Promise<{ id: string }>;
}

export default async function ManagerTicketDetailPage({
  params,
  searchParams,
}: ManagerTicketDetailPageProps) {
  const session = await getServerSession();
  if (!session || session.role !== ROLES.MANAGER) {
    redirect("/login");
  }

  const { id } = await params;
  const archive = (await searchParams).from === "archive";
  const ticketId = Number(id);
  if (!Number.isInteger(ticketId) || ticketId <= 0) {
    notFound();
  }

  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    select: {
      id: true,
      trackingCode: true,
      workOrder: {
        include: {
          report: true,
          technician: { select: { user: { select: { fullName: true } } } },
        },
      },
      title: true,
      category: true,
      description: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      unit: {
        select: {
          unitNumber: true,
          floor: true,
          blockName: true,
        },
      },
      resident: {
        select: {
          fullName: true,
          phoneNumber: true,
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

  const serializedStatusLogs = ticket.statusLogs.map((log) => ({
    ...log,
    createdAt: log.createdAt.toISOString(),
  }));

  return (
    <MobileShell
      title="جزئیات تیکت"
      subtitle={
        <span dir="ltr" className="font-mono font-semibold text-slate-600">
          {ticket.trackingCode}
        </span>
      }
      backHref={archive ? "/manager/archive" : "/manager"}
      backLabel="بازگشت به لیست"
      showLogout
    >
      <div className="space-y-4 pb-4">
        {/* Main Ticket Info Card */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              dir="ltr"
              className="rounded-lg bg-blue-50 px-2.5 py-1 font-mono text-xs font-bold text-[#1E3A8A]"
            >
              {ticket.trackingCode}
            </span>
            <StatusBadge status={ticket.status} />
          </div>

          <h2 className="mt-3 text-base font-bold text-slate-900">
            {ticket.title}
          </h2>

          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <CategoryBadge category={ticket.category} />
            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <span>{formatPersianDateTime(ticket.createdAt)}</span>
            </span>
          </div>

          <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
            <h3 className="mb-1 text-xs font-semibold text-slate-500">
              شرح مشکل
            </h3>
            <p className="whitespace-pre-line text-sm leading-6 text-slate-800">
              {ticket.description}
            </p>
          </div>
        </section>

        {ticket.workOrder ? (
          <RepairDetails
            manager
            name={ticket.workOrder.technician.user.fullName}
            report={ticket.workOrder.report}
            assignedAt={ticket.workOrder.assignedAt}
          />
        ) : (
          ["IN_REVIEW", "TECHNICIAN_DISPATCHED"].includes(ticket.status) && (
            <Link
              className={primary}
              href={"/manager/tickets/" + ticket.id + "/assign"}
            >
              <UserRoundPlus size={18} />
              ارجاع به تکنسین
            </Link>
          )
        )}
        {/* Unit & Resident Card */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <h3 className="mb-3 text-xs font-bold text-slate-500">
            اطلاعات واحد و ساکن
          </h3>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-slate-500">
                <Building2 className="h-4 w-4 text-slate-400" />
                <span>واحد مسکونی</span>
              </span>
              <span className="font-bold text-slate-900">
                {ticket.unit.blockName} • واحد {ticket.unit.unitNumber} (طبقه{" "}
                {ticket.unit.floor})
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-slate-500">
                <User className="h-4 w-4 text-slate-400" />
                <span>نام ساکن</span>
              </span>
              <span className="font-bold text-slate-900">
                {ticket.resident.fullName}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-slate-500">
                <Phone className="h-4 w-4 text-slate-400" />
                <span>شماره تماس</span>
              </span>
              <a
                href={`tel:${ticket.resident.phoneNumber}`}
                dir="ltr"
                className="font-mono font-bold text-[#2563EB] hover:underline"
              >
                {ticket.resident.phoneNumber}
              </a>
            </div>
          </div>
        </section>

        {/* Media Attachments Card */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <h3 className="mb-3 text-xs font-bold text-slate-500">
            فایل‌های پیوست
          </h3>

          {ticket.attachments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-5 text-center text-xs text-slate-500">
              فایل تصویری یا ویدئویی برای این تیکت پیوست نشده است.
            </div>
          ) : (
            <div className="space-y-3">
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
                      className="max-h-80 w-full bg-black"
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={attachment.fileUrl}
                      alt={ticket.title}
                      className="max-h-80 w-full bg-slate-100 object-contain"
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

        {/* Status Update & History (PB06) */}
        <ManagerTicketStatusPanel
          key={ticket.status + "-" + ticket.statusLogs.length}
          ticketId={ticket.id}
          initialStatus={ticket.status}
          initialStatusLogs={serializedStatusLogs}
        />

        <Link
          href={archive ? "/manager/archive" : "/manager"}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-3.5 text-sm font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
        >
          <ArrowRight className="h-4 w-4" />
          <span>بازگشت به لیست</span>
        </Link>
      </div>
    </MobileShell>
  );
}
