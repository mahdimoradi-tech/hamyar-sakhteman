import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getServerSession } from "@/lib/session";
import {
  normalizeDigits,
  PHONE_NUMBER_REGEX,
  TICKET_CATEGORIES,
} from "@/lib/constants";
import { hashPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";

const fields = z.object({
  fullName: z.string().trim().min(3, "نام کامل را وارد کنید.").max(80),
  phoneNumber: z
    .string()
    .trim()
    .transform(normalizeDigits)
    .pipe(z.string().regex(PHONE_NUMBER_REGEX, "شماره همراه معتبر نیست.")),
  specialty: z.enum([...Object.values(TICKET_CATEGORIES), "GENERAL"] as const),
});
const create = fields.extend({
  password: z.string().min(8, "رمز عبور حداقل ۸ نویسه است.").max(64),
});
const edit = fields.extend({ userId: z.number().int().positive() });

async function save(req: Request) {
  const session = await getServerSession();
  if (session?.role !== "MANAGER")
    return Response.json({ error: "دسترسی غیرمجاز" }, { status: 403 });
  const input = await req.json().catch(() => null);
  const parsed =
    req.method === "POST" ? create.safeParse(input) : edit.safeParse(input);
  if (!parsed.success)
    return Response.json(
      { error: parsed.error.issues[0].message },
      { status: 400 },
    );
  const { fullName, phoneNumber, specialty } = parsed.data;
  try {
    if ("userId" in parsed.data) {
      await prisma.user.update({
        where: { id: parsed.data.userId, role: "TECHNICIAN" },
        data: { fullName, phoneNumber, technician: { update: { specialty } } },
      });
    } else {
      await prisma.user.create({
        data: {
          fullName,
          phoneNumber,
          passwordHash: await hashPassword(parsed.data.password),
          role: "TECHNICIAN",
          isVerified: true,
          technician: { create: { specialty } },
        },
      });
    }
    return Response.json(
      { saved: true },
      { status: req.method === "POST" ? 201 : 200 },
    );
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === "P2002")
        return Response.json(
          { error: "این شماره قبلاً ثبت شده است." },
          { status: 409 },
        );
      if (e.code === "P2025")
        return Response.json({ error: "تکنسین یافت نشد." }, { status: 404 });
    }
    throw e;
  }
}
export { save as POST, save as PATCH };
