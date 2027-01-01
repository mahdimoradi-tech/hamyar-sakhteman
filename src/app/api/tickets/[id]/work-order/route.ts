import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getServerSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

const payload = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("assign"),
    technicianId: z.number().int().positive(),
    note: z.string().trim().max(500).optional(),
  }),
  z.object({
    action: z.literal("report"),
    actions: z.string().trim().min(5).max(1500),
    parts: z.string().trim().min(1).max(500),
    costToman: z.number().int().min(0).max(2147483647),
  }),
  z.object({ action: z.literal("confirm") }),
]);

class WorkflowError extends Error {
  constructor(
    message: string,
    readonly status = 409,
  ) {
    super(message);
  }
}

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession();
  if (!session)
    return Response.json({ error: "ورود لازم است." }, { status: 401 });
  const ticketId = Number((await ctx.params).id);
  const data = payload.safeParse(await req.json().catch(() => null));
  if (!Number.isSafeInteger(ticketId) || ticketId <= 0 || !data.success)
    return Response.json(
      { error: "اطلاعات فرم یا مبلغ هزینه معتبر نیست." },
      { status: 400 },
    );
  const input = data.data;
  if (
    session.role !== (input.action === "report" ? "TECHNICIAN" : "MANAGER") ||
    !session.isVerified
  )
    return Response.json({ error: "دسترسی غیرمجاز است." }, { status: 403 });
  const actor = session.userId;
  try {
    await prisma.$transaction(async (tx) => {
      const ticket = await tx.ticket.findUnique({
        where: { id: ticketId },
        include: { workOrder: { include: { report: true } } },
      });
      if (!ticket) throw new WorkflowError("تیکت پیدا نشد.", 404);
      const order = ticket.workOrder;
      const ref = ticket.trackingCode + " (" + ticket.title + ")";
      let status = ticket.status;
      let note: string;
      if (input.action === "assign") {
        if (order || !["IN_REVIEW", "TECHNICIAN_DISPATCHED"].includes(status))
          throw new WorkflowError(
            "فقط تیکت بررسی‌شده و بدون مسئول قابل ارجاع است.",
          );
        const tech = await tx.technician.findUnique({
          where: { userId: input.technicianId },
          include: { user: true },
        });
        if (
          !tech ||
          !tech.user.isVerified ||
          tech.user.role !== "TECHNICIAN" ||
          ![ticket.category, "GENERAL"].includes(tech.specialty)
        )
          throw new WorkflowError(
            "تکنسین متناسب با این خرابی را انتخاب کنید.",
            400,
          );
        await tx.workOrder.create({
          data: {
            ticketId,
            technicianId: tech.userId,
            assignedById: actor,
            note: input.note,
          },
        });
        status = "TECHNICIAN_DISPATCHED";
        note =
          "ارجاع به " +
          tech.user.fullName +
          (input.note ? "؛ " + input.note : "");
        await tx.notification.create({
          data: {
            userId: tech.userId,
            ticketId,
            type: "ASSIGNED",
            title: "ارجاع تیکت جدید",
            message: "تیکت " + ref + " به شما ارجاع شد.",
          },
        });
      } else {
        if (
          !order ||
          (input.action === "report" && order.technicianId !== actor)
        )
          throw new WorkflowError("این تیکت در کارتابل شما نیست.", 403);
        if (status !== "TECHNICIAN_DISPATCHED")
          throw new WorkflowError("پرونده بسته شده است.");
        if (input.action === "report") {
          if (order.report) throw new WorkflowError("گزارش قبلاً ثبت شده است.");
          const { actions, parts, costToman } = input;
          await tx.repairReport.create({
            data: { ticketId, actions, parts, costToman },
          });
          note = "گزارش تعمیر ثبت شد و در انتظار تأیید مدیر است.";
          await tx.notification.create({
            data: {
              userId: order.assignedById,
              ticketId,
              type: "REPORT_SUBMITTED",
              title: "گزارش تعمیر آماده بررسی است",
              message: "گزارش تیکت " + ref + " را بررسی کنید.",
            },
          });
        } else {
          if (!order.report || order.report.confirmedAt)
            throw new WorkflowError("گزارشی برای تأیید وجود ندارد.");
          await tx.repairReport.update({
            where: { ticketId },
            data: { confirmedAt: new Date(), confirmedById: actor },
          });
          note = "مدیر ساختمان انجام تعمیر را تأیید کرد و تیکت بسته شد.";
          status = "RESOLVED";
        }
      }
      await tx.ticket.update({ where: { id: ticketId }, data: { status } });
      await tx.ticketStatusLog.create({
        data: {
          ticketId,
          fromStatus: ticket.status,
          toStatus: status,
          changedById: actor,
          note,
        },
      });
      if (status !== ticket.status) {
        const label = status === "RESOLVED" ? "حل‌شده" : "اعزام تکنسین";
        await tx.notification.create({
          data: {
            userId: ticket.residentId,
            ticketId,
            type: "STATUS_CHANGED",
            title: "به‌روزرسانی وضعیت تیکت",
            message: "وضعیت تیکت " + ref + " به «" + label + "» تغییر یافت.",
          },
        });
      }
    });
    return Response.json({ saved: true });
  } catch (e) {
    if (e instanceof WorkflowError)
      return Response.json({ error: e.message }, { status: e.status });
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
      return Response.json(
        { error: "این عملیات قبلاً انجام شده است." },
        { status: 409 },
      );
    throw e;
  }
}
