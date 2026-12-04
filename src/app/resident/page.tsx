import { redirect } from "next/navigation";
import { ResidentPortal } from "@/components/ResidentPortal";
import { ROLES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "@/lib/session";

interface ResidentPageProps {
  searchParams: Promise<{ tab?: string }>;
}

export default async function ResidentPage({ searchParams }: ResidentPageProps) {
  const session = await getServerSession();
  if (!session || session.role !== ROLES.RESIDENT || !session.isVerified) {
    redirect("/login");
  }

  const [resident, tickets, params] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        fullName: true,
        isVerified: true,
        units: {
          orderBy: { id: "asc" },
          select: {
            id: true,
            unitNumber: true,
            floor: true,
            blockName: true,
          },
        },
      },
    }),
    prisma.ticket.findMany({
      where: { residentId: session.userId },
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
    searchParams,
  ]);

  if (!resident || !resident.isVerified) {
    redirect("/login");
  }

  const initialTickets = tickets.map((t) => ({
    ...t,
    createdAt: t.createdAt.toISOString(),
    attachments: t.attachments.map((a) => ({
      ...a,
      uploadedAt: a.uploadedAt.toISOString(),
    })),
  }));

  return (
    <ResidentPortal
      residentName={resident.fullName}
      unit={resident.units[0] ?? null}
      initialTickets={initialTickets}
      initialTab={params.tab === "tickets" ? "tickets" : "submit"}
    />
  );
}
