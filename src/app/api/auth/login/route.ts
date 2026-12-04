import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  getDashboardPathForRole,
  setSessionCookie,
  signSessionToken,
} from "@/lib/auth";
import {
  PHONE_NUMBER_REGEX,
  ROLES,
  normalizeDigits,
  type UserRole,
} from "@/lib/constants";
import { verifyPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";

const loginSchema = z.object({
  phoneNumber: z
    .string({ error: "شماره موبایل الزامی است." })
    .transform((v) => normalizeDigits(v.trim()))
    .refine((v) => PHONE_NUMBER_REGEX.test(v), {
      message: "شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود.",
    }),
  password: z
    .string({ error: "رمز عبور الزامی است." })
    .min(1, "لطفاً رمز عبور را وارد کنید."),
  role: z.enum([ROLES.RESIDENT, ROLES.MANAGER, ROLES.TECHNICIAN], {
    error: "نقش کاربری معتبر نیست.",
  }),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "ساختار درخواست نامعتبر است." },
        { status: 400 }
      );
    }

    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "اطلاعات واردشده معتبر نیست.",
        },
        { status: 400 }
      );
    }

    const { phoneNumber, password, role } = parsed.data;

    const user = await prisma.user.findUnique({
      where: { phoneNumber },
      select: {
        id: true,
        fullName: true,
        phoneNumber: true,
        passwordHash: true,
        role: true,
        isVerified: true,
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
      return NextResponse.json(
        { error: "شماره موبایل یا رمز عبور نادرست است." },
        { status: 401 }
      );
    }

    const isPasswordValid = await verifyPassword(password, user.passwordHash);
    if (!isPasswordValid) {
      return NextResponse.json(
        { error: "شماره موبایل یا رمز عبور نادرست است." },
        { status: 401 }
      );
    }

    if (user.role !== role) {
      return NextResponse.json(
        { error: "نقش انتخاب‌شده با حساب کاربری شما مطابقت ندارد." },
        { status: 403 }
      );
    }

    if (user.role === ROLES.RESIDENT && !user.isVerified) {
      return NextResponse.json(
        {
          error:
            "حساب کاربری شما هنوز توسط مدیر ساختمان تأیید نشده است.",
        },
        { status: 403 }
      );
    }

    const userRole = user.role as UserRole;
    const token = await signSessionToken({
      userId: user.id,
      role: userRole,
      fullName: user.fullName,
      isVerified: user.isVerified,
    });

    const response = NextResponse.json(
      {
        user: {
          id: user.id,
          fullName: user.fullName,
          phoneNumber: user.phoneNumber,
          role: userRole,
          isVerified: user.isVerified,
          units: user.units,
        },
        redirectTo: getDashboardPathForRole(userRole),
      },
      { status: 200 }
    );

    setSessionCookie(response, token);
    return response;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "خطای سرور در فرآیند ورود رخ داد." },
      { status: 500 }
    );
  }
}
