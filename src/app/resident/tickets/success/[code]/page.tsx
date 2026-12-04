import { notFound, redirect } from "next/navigation";
import { TicketSuccessCard } from "@/components/TicketSuccessCard";
import { ROLES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "@/lib/session";

interface SuccessPageProps {
  params: Promise<{ code: string }>;
}

export default async function TicketSuccessPage({ params }: SuccessPageProps) {
  const session = await getServerSession();
  if (!session || session.role !== ROLES.RESIDENT || !session.isVerified) {
    redirect("/login");
  }

  const { code } = await params;
  const decodedCode = decodeURIComponent(code).trim();

  const ticket = await prisma.ticket.findUnique({
    where: { trackingCode: decodedCode },
    select: {
      trackingCode: true,
      title: true,
      category: true,
      status: true,
      residentId: true,
      unit: {
        select: {
          unitNumber: true,
        },
      },
    },
  });

  if (!ticket || ticket.residentId !== session.userId) {
    notFound();
  }

  return (
    <TicketSuccessCard
      trackingCode={ticket.trackingCode}
      title={ticket.title}
      category={ticket.category}
      status={ticket.status}
      unitNumber={ticket.unit.unitNumber}
    />
  );
}
