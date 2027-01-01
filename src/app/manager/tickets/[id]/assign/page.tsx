import { notFound, redirect } from "next/navigation";
import { MobileShell } from "@/components/MobileShell";
import { AssignForm } from "@/components/RepairForms";
import { RequestInfo } from "@/components/RepairDetails";
import { getServerSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
export default async function Assign({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getServerSession();
  if (session?.role !== "MANAGER") redirect("/login");
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id <= 0) notFound();
  const ticket = await prisma.ticket.findUnique({
    where: { id },
    include: { unit: true, workOrder: true },
  });
  if (!ticket) notFound();
  const back = "/manager/tickets/" + id;
  if (
    ticket.workOrder ||
    !["IN_REVIEW", "TECHNICIAN_DISPATCHED"].includes(ticket.status)
  )
    redirect(back);
  const crew = await prisma.technician.findMany({
    where: {
      specialty: { in: [ticket.category, "GENERAL"] },
      user: { role: "TECHNICIAN", isVerified: true },
    },
    select: {
      userId: true,
      specialty: true,
      user: { select: { fullName: true, phoneNumber: true } },
    },
    orderBy: { userId: "asc" },
  });
  return (
    <MobileShell
      title="ارجاع تیکت به تکنسین"
      subtitle={ticket.trackingCode}
      backHref={back}
      showLogout
    >
      <div className="space-y-4">
        <RequestInfo ticket={ticket} />
        <AssignForm crew={crew} id={id} />
      </div>
    </MobileShell>
  );
}
