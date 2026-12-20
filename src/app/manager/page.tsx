import { redirect } from "next/navigation";
import { ManagerPortal } from "@/components/ManagerPortal";
import {
  ROLES,
  TICKET_STATUSES,
  type TicketCategory,
} from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "@/lib/session";

interface ManagerPageProps {
  searchParams: Promise<{ tab?: string }>;
}

export default async function ManagerPage({ searchParams }: ManagerPageProps) {
  const session = await getServerSession();
  if (!session || session.role !== ROLES.MANAGER) {
    redirect("/login");
  }

  const [tickets, units, params] = await Promise.all([
    prisma.ticket.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        trackingCode: true,
        title: true,
        category: true,
        description: true,
        status: true,
        createdAt: true,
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
      },
    }),
    prisma.unit.findMany({
      where: {
        resident: {
          role: ROLES.RESIDENT,
        },
      },
      orderBy: [
        { resident: { isVerified: "asc" } },
        { resident: { createdAt: "desc" } },
      ],
      select: {
        id: true,
        unitNumber: true,
        floor: true,
        blockName: true,
        residentId: true,
        resident: {
          select: {
            id: true,
            fullName: true,
            phoneNumber: true,
            isVerified: true,
            createdAt: true,
          },
        },
        _count: {
          select: {
            tickets: true,
          },
        },
      },
    }),
    searchParams,
  ]);

  let received = 0;
  let inReview = 0;
  let dispatched = 0;
  let resolved = 0;
  const categoryCounts: Record<TicketCategory, number> = {
    ELEVATOR: 0,
    PLUMBING: 0,
    ELECTRICAL: 0,
    BOILER_ROOM: 0,
  };

  for (const ticket of tickets) {
    if (ticket.status === TICKET_STATUSES.RECEIVED) received += 1;
    else if (ticket.status === TICKET_STATUSES.IN_REVIEW) inReview += 1;
    else if (ticket.status === TICKET_STATUSES.TECHNICIAN_DISPATCHED)
      dispatched += 1;
    else if (ticket.status === TICKET_STATUSES.RESOLVED) resolved += 1;

    if (ticket.category in categoryCounts) {
      categoryCounts[ticket.category as TicketCategory] += 1;
    }
  }

  const initialTickets = tickets.map((t) => ({
    ...t,
    createdAt: t.createdAt.toISOString(),
    attachments: t.attachments.map((a) => ({
      ...a,
      uploadedAt: a.uploadedAt.toISOString(),
    })),
  }));

  const initialUnits = units.map((u) => ({
    id: u.id,
    unitNumber: u.unitNumber,
    floor: u.floor,
    blockName: u.blockName,
    residentId: u.residentId,
    resident: {
      ...u.resident,
      createdAt: u.resident.createdAt.toISOString(),
    },
    ticketCount: u._count.tickets,
  }));

  const initialTab =
    params.tab === "units"
      ? "units"
      : params.tab === "dashboard"
        ? "dashboard"
        : "tickets";

  return (
    <ManagerPortal
      managerName={session.fullName}
      initialTickets={initialTickets}
      initialKpis={{
        total: tickets.length,
        received,
        inReview,
        dispatched,
        resolved,
      }}
      initialCategoryCounts={categoryCounts}
      initialUnits={initialUnits}
      initialTab={initialTab}
    />
  );
}
