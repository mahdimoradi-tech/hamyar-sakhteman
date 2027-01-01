import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSessionFromRequest } from "@/lib/auth";
import {
  ROLES,
  TICKET_STATUSES,
  TICKET_STATUS_LABELS,
  type TicketStatus,
} from "@/lib/constants";
import { prisma } from "@/lib/prisma";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const updateStatusSchema = z.object({
  status: z.enum(
    [
      TICKET_STATUSES.RECEIVED,
      TICKET_STATUSES.IN_REVIEW,
      TICKET_STATUSES.TECHNICIAN_DISPATCHED,
      TICKET_STATUSES.RESOLVED,
    ],
    { error: "وضعیت انتخاب‌شده معتبر نیست." },
  ),
  note: z
    .string({ error: "یادداشت مدیر باید متن معتبر باشد." })
    .trim()
    .max(500, "یادداشت مدیر نباید بیشتر از ۵۰۰ کاراکتر باشد.")
    .optional(),
});

class StatusTransitionError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json(
        { error: "احراز هویت انجام نشده است." },
        { status: 401 },
      );
    }

    if (session.role !== ROLES.MANAGER) {
      return NextResponse.json(
        { error: "فقط مدیر ساختمان مجاز به تغییر وضعیت تیکت است." },
        { status: 403 },
      );
    }

    const { id } = await context.params;
    const ticketId = Number(id);
    if (!Number.isInteger(ticketId) || ticketId <= 0) {
      return NextResponse.json(
        { error: "شناسه تیکت معتبر نیست." },
        { status: 400 },
      );
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = updateStatusSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "اطلاعات ارسالی برای تغییر وضعیت معتبر نیست.",
        },
        { status: 400 },
      );
    }

    const nextStatus: TicketStatus = parsed.data.status;
    const normalizedNote =
      parsed.data.note && parsed.data.note.length > 0 ? parsed.data.note : null;

    const updatedTicket = await prisma.$transaction(async (tx) => {
      const currentTicket = await tx.ticket.findUnique({
        where: { id: ticketId },
        select: {
          id: true,
          trackingCode: true,
          title: true,
          status: true,
          residentId: true,
          workOrder: { select: { ticketId: true } },
        },
      });

      if (!currentTicket) {
        throw new StatusTransitionError("تیکت مورد نظر یافت نشد.", 404);
      }

      if (
        currentTicket.status !== nextStatus &&
        (currentTicket.workOrder ||
          currentTicket.status === "RESOLVED" ||
          nextStatus === "TECHNICIAN_DISPATCHED" ||
          nextStatus === "RESOLVED")
      ) {
        throw new StatusTransitionError(
          "برای اعزام یا بستن تیکت از بخش ارجاع و تأیید گزارش تعمیر استفاده کنید.",
          409,
        );
      }
      if (currentTicket.status === nextStatus && !normalizedNote) {
        throw new StatusTransitionError(
          "وضعیت انتخاب‌شده با وضعیت فعلی یکسان است. در صورت نیاز یادداشتی وارد کنید.",
          400,
        );
      }

      await tx.ticket.update({
        where: { id: currentTicket.id },
        data: { status: nextStatus },
      });

      await tx.ticketStatusLog.create({
        data: {
          ticketId: currentTicket.id,
          fromStatus: currentTicket.status,
          toStatus: nextStatus,
          note: normalizedNote,
          changedById: session.userId,
        },
      });

      const statusLabelFa = TICKET_STATUS_LABELS[nextStatus];
      const noteSummary = normalizedNote
        ? normalizedNote.length > 100
          ? `${normalizedNote.slice(0, 100)}...`
          : normalizedNote
        : null;
      const notificationMessage = noteSummary
        ? `وضعیت تیکت ${currentTicket.trackingCode} (${currentTicket.title}) به «${statusLabelFa}» تغییر یافت. یادداشت مدیر: ${noteSummary}`
        : `وضعیت تیکت ${currentTicket.trackingCode} (${currentTicket.title}) به «${statusLabelFa}» تغییر یافت.`;

      await tx.notification.create({
        data: {
          userId: currentTicket.residentId,
          ticketId: currentTicket.id,
          type: "STATUS_CHANGED",
          title: "به‌روزرسانی وضعیت تیکت",
          message: notificationMessage,
        },
      });

      return tx.ticket.findUnique({
        where: { id: currentTicket.id },
        select: {
          id: true,
          trackingCode: true,
          title: true,
          category: true,
          description: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          unit: {
            select: {
              id: true,
              unitNumber: true,
              floor: true,
              blockName: true,
            },
          },
          resident: {
            select: {
              id: true,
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
    });

    if (!updatedTicket) {
      throw new StatusTransitionError(
        "خطا در بازیابی تیکت به‌روزرسانی‌شده.",
        500,
      );
    }

    return NextResponse.json(
      {
        message: "وضعیت تیکت به‌روزرسانی شد و اعلان به ساکن ارسال گردید.",
        ticket: updatedTicket,
        statusLogs: updatedTicket.statusLogs,
      },
      { status: 200 },
    );
  } catch (error) {
    if (error instanceof StatusTransitionError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode },
      );
    }

    console.error("Update ticket status error:", error);
    return NextResponse.json(
      { error: "خطای سرور در به‌روزرسانی وضعیت تیکت رخ داد." },
      { status: 500 },
    );
  }
}
