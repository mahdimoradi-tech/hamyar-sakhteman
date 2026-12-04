import { NextResponse, type NextRequest } from "next/server";
import { clearSessionCookie, getSessionFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json(
        { error: "احراز هویت انجام نشده است." },
        { status: 401 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        fullName: true,
        phoneNumber: true,
        role: true,
        isVerified: true,
        createdAt: true,
        units: {
          select: {
            id: true,
            unitNumber: true,
            floor: true,
            blockName: true,
          },
        },
      },
    });

    if (!user) {
      const response = NextResponse.json(
        { error: "حساب کاربری یافت نشد." },
        { status: 401 }
      );
      clearSessionCookie(response);
      return response;
    }

    return NextResponse.json({ user }, { status: 200 });
  } catch (error) {
    console.error("Get me error:", error);
    return NextResponse.json(
      { error: "خطای سرور در دریافت اطلاعات کاربر رخ داد." },
      { status: 500 }
    );
  }
}
