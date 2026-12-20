import { NextResponse, type NextRequest } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json(
        { error: "احراز هویت انجام نشده است." },
        { status: 401 }
      );
    }

    if (
      session.role !== ROLES.RESIDENT &&
      session.role !== ROLES.MANAGER
    ) {
      return NextResponse.json(
        { error: "دسترسی غیرمجاز است." },
        { status: 403 }
      );
    }

    if (session.role === ROLES.RESIDENT && !session.isVerified) {
      return NextResponse.json(
        { error: "حساب کاربری شما هنوز توسط مدیر ساختمان تأیید نشده است." },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    const ticketId = Number(id);
    if (!Number.isInteger(ticketId) || ticketId <= 0) {
      return NextResponse.json(
        { error: "شناسه تیکت معتبر نیست." },
        { status: 400 }
      );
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

    if (!ticket) {
      return NextResponse.json(
        { error: "تیکت مورد نظر یافت نشد." },
        { status: 404 }
      );
    }

    if (
      session.role === ROLES.RESIDENT &&
      ticket.residentId !== session.userId
    ) {
      return NextResponse.json(
        { error: "شما مجاز به مشاهده این تیکت نیستید." },
        { status: 403 }
      );
    }

    // Never expose phone numbers outside MANAGER endpoints
    if (session.role !== ROLES.MANAGER) {
      const { resident, ...rest } = ticket;
      return NextResponse.json(
        {
          ticket: {
            ...rest,
            resident: {
              id: resident.id,
              fullName: resident.fullName,
            },
          },
        },
        { status: 200 }
      );
    }

    return NextResponse.json({ ticket }, { status: 200 });
  } catch (error) {
    console.error("Get ticket detail error:", error);
    return NextResponse.json(
      { error: "خطای سرور در دریافت جزئیات تیکت رخ داد." },
      { status: 500 }
    );
  }
}
