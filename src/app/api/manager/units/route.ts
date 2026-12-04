import { NextResponse, type NextRequest } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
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

    if (session.role !== ROLES.MANAGER) {
      return NextResponse.json(
        { error: "دسترسی غیرمجاز است." },
        { status: 403 }
      );
    }

    const units = await prisma.unit.findMany({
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
    });

    const verified = units.filter((u) => u.resident.isVerified).length;
    const pending = units.length - verified;

    return NextResponse.json(
      {
        units,
        summary: {
          total: units.length,
          verified,
          pending,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Get manager units error:", error);
    return NextResponse.json(
      { error: "خطای سرور در دریافت فهرست واحدها رخ داد." },
      { status: 500 }
    );
  }
}
