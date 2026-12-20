import { NextResponse, type NextRequest } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function PATCH(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json(
        { error: "احراز هویت انجام نشده است." },
        { status: 401 }
      );
    }

    const result = await prisma.notification.updateMany({
      where: {
        userId: session.userId,
        isRead: false,
      },
      data: {
        isRead: true,
      },
    });

    return NextResponse.json(
      {
        message: "تمام اعلان‌ها به‌عنوان خوانده‌شده علامت‌گذاری شدند.",
        updatedCount: result.count,
        unreadCount: 0,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Mark all notifications read error:", error);
    return NextResponse.json(
      { error: "خطای سرور در خواندن همه اعلان‌ها رخ داد." },
      { status: 500 }
    );
  }
}
