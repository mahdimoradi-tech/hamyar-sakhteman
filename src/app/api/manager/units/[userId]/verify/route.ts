import { NextResponse, type NextRequest } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";

interface RouteContext {
  params: Promise<{ userId: string }>;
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

    if (session.role !== ROLES.MANAGER) {
      return NextResponse.json(
        { error: "دسترسی غیرمجاز است." },
        { status: 403 }
      );
    }

    const { userId } = await context.params;
    const parsedUserId = Number(userId);
    if (!Number.isInteger(parsedUserId) || parsedUserId <= 0) {
      return NextResponse.json(
        { error: "شناسه ساکن معتبر نیست." },
        { status: 400 }
      );
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: parsedUserId },
      select: {
        id: true,
        fullName: true,
        phoneNumber: true,
        role: true,
        isVerified: true,
      },
    });

    if (!targetUser) {
      return NextResponse.json(
        { error: "کاربر مورد نظر یافت نشد." },
        { status: 404 }
      );
    }

    if (targetUser.role !== ROLES.RESIDENT) {
      return NextResponse.json(
        { error: "فقط حساب ساکنان قابل تأیید است." },
        { status: 400 }
      );
    }

    const updatedUser = await prisma.user.update({
      where: { id: parsedUserId },
      data: { isVerified: true },
      select: {
        id: true,
        fullName: true,
        phoneNumber: true,
        role: true,
        isVerified: true,
      },
    });

    return NextResponse.json(
      {
        message: "واحد و حساب ساکن با موفقیت تأیید شد.",
        user: updatedUser,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Verify resident unit error:", error);
    return NextResponse.json(
      { error: "خطای سرور در تأیید واحد رخ داد." },
      { status: 500 }
    );
  }
}
