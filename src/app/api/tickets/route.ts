import { Prisma } from "@prisma/client";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSessionFromRequest } from "@/lib/auth";
import {
  ROLES,
  TICKET_CATEGORIES,
  TICKET_STATUSES,
  normalizeDigits,
  type TicketCategory,
  type TicketStatus,
} from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { generateUniqueTrackingCode } from "@/lib/tracking";
import {
  UploadValidationError,
  removeUploadSilently,
  saveTicketUpload,
  type SavedUploadResult,
} from "@/lib/uploads";

const createTicketSchema = z.object({
  category: z.enum(
    [
      TICKET_CATEGORIES.ELEVATOR,
      TICKET_CATEGORIES.PLUMBING,
      TICKET_CATEGORIES.ELECTRICAL,
      TICKET_CATEGORIES.BOILER_ROOM,
    ],
    { error: "دسته‌بندی خرابی معتبر نیست." }
  ),
  title: z
    .string({ error: "عنوان خرابی الزامی است." })
    .trim()
    .min(3, "عنوان خرابی باید حداقل ۳ کاراکتر باشد.")
    .max(120, "عنوان خرابی بیش از حد طولانی است."),
  description: z
    .string({ error: "توضیحات مشکل الزامی است." })
    .trim()
    .min(5, "توضیحات مشکل باید حداقل ۵ کاراکتر باشد.")
    .max(2000, "توضیحات مشکل بیش از حد طولانی است."),
});

const VALID_STATUS_SET = new Set<string>(Object.values(TICKET_STATUSES));
const VALID_CATEGORY_SET = new Set<string>(Object.values(TICKET_CATEGORIES));

export async function POST(request: NextRequest) {
  let uploadedFile: SavedUploadResult | null = null;

  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json(
        { error: "احراز هویت انجام نشده است." },
        { status: 401 }
      );
    }

    if (session.role !== ROLES.RESIDENT) {
      return NextResponse.json(
        { error: "فقط ساکنان مجاز به ثبت تیکت هستند." },
        { status: 403 }
      );
    }

    const resident = await prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        role: true,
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
    });

    if (!resident || resident.role !== ROLES.RESIDENT || !resident.isVerified) {
      return NextResponse.json(
        { error: "حساب کاربری شما هنوز توسط مدیر ساختمان تأیید نشده است." },
        { status: 403 }
      );
    }

    const primaryUnit = resident.units[0];
    if (!primaryUnit) {
      return NextResponse.json(
        { error: "واحد مسکونی برای حساب کاربری شما ثبت نشده است." },
        { status: 400 }
      );
    }

    const formData = await request.formData().catch(() => null);
    if (!formData) {
      return NextResponse.json(
        { error: "فرمت ارسال اطلاعات باید multipart/form-data باشد." },
        { status: 400 }
      );
    }

    const rawCategory = formData.get("category");
    const rawTitle = formData.get("title");
    const rawDescription = formData.get("description");
    const rawFile = formData.get("file");

    const parsed = createTicketSchema.safeParse({
      category: typeof rawCategory === "string" ? rawCategory : undefined,
      title: typeof rawTitle === "string" ? rawTitle : undefined,
      description: typeof rawDescription === "string" ? rawDescription : undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "اطلاعات تیکت معتبر نیست.",
        },
        { status: 400 }
      );
    }

    if (rawFile instanceof File && rawFile.size > 0) {
      uploadedFile = await saveTicketUpload(rawFile);
    }

    const { category, title, description } = parsed.data;

    let createdTicket = null;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const trackingCode = await generateUniqueTrackingCode();
      try {
        createdTicket = await prisma.$transaction(async (tx) => {
          const ticket = await tx.ticket.create({
            data: {
              trackingCode,
              title,
              category,
              description,
              status: TICKET_STATUSES.RECEIVED,
              unitId: primaryUnit.id,
              residentId: resident.id,
              attachments: uploadedFile
                ? {
                    create: {
                      fileUrl: uploadedFile.fileUrl,
                      fileType: uploadedFile.fileType,
                    },
                  }
                : undefined,
            },
            include: {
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
          });

          // Initial TicketStatusLog entry
          await tx.ticketStatusLog.create({
            data: {
              ticketId: ticket.id,
              fromStatus: null,
              toStatus: TICKET_STATUSES.RECEIVED,
              note: "تیکت توسط ساکن ثبت شد.",
              changedById: session.userId,
            },
          });

          // PB09: Instant NEW_TICKET alert for all MANAGER users
          const managers = await tx.user.findMany({
            where: { role: ROLES.MANAGER },
            select: { id: true },
          });

          if (managers.length > 0) {
            await tx.notification.createMany({
              data: managers.map((manager) => ({
                userId: manager.id,
                ticketId: ticket.id,
                type: "NEW_TICKET",
                title: "ثبت تیکت خرابی جدید",
                message: `تیکت جدید ${ticket.trackingCode} توسط واحد ${primaryUnit.unitNumber} ثبت شد: ${ticket.title}`,
              })),
            });
          }

          return ticket;
        });
        break;
      } catch (err) {
        if (
          err instanceof Prisma.PrismaClientKnownRequestError &&
          err.code === "P2002" &&
          attempt < 4
        ) {
          continue;
        }
        throw err;
      }
    }

    if (!createdTicket) {
      throw new Error("Failed to create ticket with unique tracking code.");
    }

    return NextResponse.json(
      {
        message: "تیکت با موفقیت ثبت شد.",
        trackingCode: createdTicket.trackingCode,
        ticket: createdTicket,
      },
      { status: 201 }
    );
  } catch (error) {
    if (uploadedFile) {
      await removeUploadSilently(uploadedFile.absolutePath);
    }

    if (error instanceof UploadValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    console.error("Create ticket error:", error);
    return NextResponse.json(
      { error: "خطای سرور در ثبت تیکت رخ داد." },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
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

    const { searchParams } = request.nextUrl;
    const statusParam = searchParams.get("status")?.trim();
    const categoryParam = searchParams.get("category")?.trim();
    const queryParam = searchParams.get("q")?.trim();

    const where: Prisma.TicketWhereInput = {};

    if (queryParam) {
      const normalizedCodeQuery = normalizeDigits(queryParam).toUpperCase();
      where.OR = [
        { trackingCode: { contains: normalizedCodeQuery } },
        { title: { contains: queryParam } },
      ];
    }

    if (statusParam && statusParam !== "ALL") {
      if (!VALID_STATUS_SET.has(statusParam)) {
        return NextResponse.json(
          { error: "فیلتر وضعیت تیکت معتبر نیست." },
          { status: 400 }
        );
      }
      where.status = statusParam as TicketStatus;
    }

    if (categoryParam && categoryParam !== "ALL") {
      if (!VALID_CATEGORY_SET.has(categoryParam)) {
        return NextResponse.json(
          { error: "فیلتر دسته‌بندی تیکت معتبر نیست." },
          { status: 400 }
        );
      }
      where.category = categoryParam as TicketCategory;
    }

    if (session.role === ROLES.RESIDENT) {
      where.residentId = session.userId;

      const tickets = await prisma.ticket.findMany({
        where,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          trackingCode: true,
          title: true,
          category: true,
          description: true,
          status: true,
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
          attachments: {
            select: {
              id: true,
              fileUrl: true,
              fileType: true,
              uploadedAt: true,
            },
          },
        },
      });

      return NextResponse.json({ tickets }, { status: 200 });
    }

    // MANAGER view: includes resident name + phoneNumber + overall KPIs and category breakdown
    const [tickets, statusGroups, categoryGroups] = await Promise.all([
      prisma.ticket.findMany({
        where,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          trackingCode: true,
          title: true,
          category: true,
          description: true,
          status: true,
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
        },
      }),
      prisma.ticket.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
      prisma.ticket.groupBy({
        by: ["category"],
        _count: { _all: true },
      }),
    ]);

    const statusCountMap: Record<string, number> = {};
    let total = 0;
    for (const row of statusGroups) {
      statusCountMap[row.status] = row._count._all;
      total += row._count._all;
    }

    const categoryCounts: Record<TicketCategory, number> = {
      ELEVATOR: 0,
      PLUMBING: 0,
      ELECTRICAL: 0,
      BOILER_ROOM: 0,
    };
    for (const row of categoryGroups) {
      if (row.category in categoryCounts) {
        categoryCounts[row.category as TicketCategory] = row._count._all;
      }
    }

    return NextResponse.json(
      {
        tickets,
        kpis: {
          total,
          received: statusCountMap[TICKET_STATUSES.RECEIVED] ?? 0,
          inReview: statusCountMap[TICKET_STATUSES.IN_REVIEW] ?? 0,
          dispatched:
            statusCountMap[TICKET_STATUSES.TECHNICIAN_DISPATCHED] ?? 0,
          resolved: statusCountMap[TICKET_STATUSES.RESOLVED] ?? 0,
        },
        categoryCounts,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Get tickets error:", error);
    return NextResponse.json(
      { error: "خطای سرور در دریافت فهرست تیکت‌ها رخ داد." },
      { status: 500 }
    );
  }
}
