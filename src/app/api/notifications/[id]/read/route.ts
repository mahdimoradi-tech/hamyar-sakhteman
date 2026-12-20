import { NextResponse, type NextRequest } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json(
        { error: "احراز هویت انجام نشده است." },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const notificationId = Number(id);
    if (!Number.isInteger(notificationId) || notificationId <= 0) {
      return NextResponse.json(
        { error: "شناسه اعلان معتبر نیست." },
        { status: 400 }
      );
    }

    const existing = await prisma.notification.findFirst({
      where: {
        id: notificationId,
        userId: session.userId,
      },
      select: {
        id: true,
        isRead: true,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "اعلان مورد نظر یافت نشد." },
        { status: 404 }
      );
    }

    const updated = existing.isRead
      ? existing
      : await prisma.notification.update({
          where: { id: existing.id },
          data: { isRead: true },
          select: {
            id: true,
            isRead: true,
          },
        });

    const unreadCount = await prisma.notification.count({
      where: {
        userId: session.userId,
        isRead: false,
      },
    });

    return NextResponse.json(
      {
        message: "اعلان به‌عنوان خوانده‌شده علامت‌گذاری شد.",
        notification: updated,
        unreadCount,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Mark notification read error:", error);
    return NextResponse.json(
      { error: "خطای سرور در به‌روزرسانی وضعیت اعلان رخ داد." },
      { status: 500 }
    );
  }
}
