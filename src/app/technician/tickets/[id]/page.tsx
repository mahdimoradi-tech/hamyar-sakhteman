import { notFound, redirect } from "next/navigation";
import { MobileShell } from "@/components/MobileShell";
import { ReportForm } from "@/components/RepairForms";
import { RequestInfo, RepairDetails } from "@/components/RepairDetails";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "@/lib/session";

export default async function Job({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getServerSession();
  if (session?.role !== "TECHNICIAN" || !session.isVerified) redirect("/login");
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id <= 0) notFound();
  const order = await prisma.workOrder.findFirst({
    where: { ticketId: id, technicianId: session.userId },
    include: {
      ticket: { include: { unit: true } },
      report: true,
      technician: { select: { user: { select: { fullName: true } } } },
    },
  });
  if (!order) notFound();
  return (
    <MobileShell
      title="جزئیات دستور کار"
      subtitle={order.ticket.trackingCode}
      backHref="/technician"
      showLogout
    >
      <div className="space-y-4">
        <RequestInfo ticket={order.ticket} note={order.note} />
        {order.report ? (
          <RepairDetails
            report={order.report}
            assignedAt={order.assignedAt}
            name={order.technician.user.fullName}
          />
        ) : (
          <ReportForm id={id} />
        )}
      </div>
    </MobileShell>
  );
}
