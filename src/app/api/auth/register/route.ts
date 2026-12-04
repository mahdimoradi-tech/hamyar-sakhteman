import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  PHONE_NUMBER_REGEX,
  ROLES,
  normalizeDigits,
} from "@/lib/constants";
import { hashPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";

const registerSchema = z.object({
  fullName: z
    .string({ error: "نام و نام خانوادگی الزامی است." })
    .trim()
    .min(2, "نام و نام خانوادگی باید حداقل ۲ کاراکتر باشد.")
    .max(100, "نام و نام خانوادگی بیش از حد طولانی است."),
  phoneNumber: z
    .string({ error: "شماره موبایل الزامی است." })
    .transform((v) => normalizeDigits(v.trim()))
    .refine((v) => PHONE_NUMBER_REGEX.test(v), {
      message: "شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود.",
    }),
  unitNumber: z
    .string({ error: "شماره واحد الزامی است." })
    .transform((v) => normalizeDigits(v.trim()))
    .refine((v) => v.length >= 1 && v.length <= 20, {
      message: "شماره واحد معتبر نیست.",
    }),
  floor: z.preprocess(
    (v) => (typeof v === "string" ? normalizeDigits(v.trim()) : v),
    z.coerce
      .number({ error: "شماره طبقه باید عدد باشد." })
      .int("شماره طبقه باید عدد صحیح باشد.")
      .min(-5, "شماره طبقه معتبر نیست.")
      .max(100, "شماره طبقه معتبر نیست.")
  ),
  blockName: z
    .string()
    .trim()
    .max(50, "نام بلوک بیش از حد طولانی است.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : "بلوک A")),
  password: z
    .string({ error: "رمز عبور الزامی است." })
    .min(6, "رمز عبور باید حداقل ۶ کاراکتر باشد.")
    .max(100, "رمز عبور بیش از حد طولانی است."),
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

    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "اطلاعات واردشده معتبر نیست.",
        },
        { status: 400 }
      );
    }

    const { fullName, phoneNumber, unitNumber, floor, blockName, password } =
      parsed.data;

    const existingUser = await prisma.user.findUnique({
      where: { phoneNumber },
      select: { id: true },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "این شماره موبایل قبلاً در سامانه ثبت شده است." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);

    const createdUser = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          fullName,
          phoneNumber,
          passwordHash,
          role: ROLES.RESIDENT,
          isVerified: false,
        },
        select: {
          id: true,
          fullName: true,
          phoneNumber: true,
          role: true,
          isVerified: true,
          createdAt: true,
        },
      });

      const unit = await tx.unit.create({
        data: {
          unitNumber,
          floor,
          blockName,
          residentId: user.id,
        },
        select: {
          id: true,
          unitNumber: true,
          floor: true,
          blockName: true,
        },
      });

      return { ...user, units: [unit] };
    });

    return NextResponse.json(
      {
        message:
          "ثبت‌نام واحد با موفقیت انجام شد و پس از تأیید مدیر ساختمان فعال می‌شود.",
        user: createdUser,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json(
      { error: "خطای سرور در فرآیند ثبت‌نام رخ داد." },
      { status: 500 }
    );
  }
}
