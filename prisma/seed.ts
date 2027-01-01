import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

interface SeedUserInput {
  fullName: string;
  phoneNumber: string;
  password: string;
  role: "RESIDENT" | "MANAGER" | "TECHNICIAN";
  isVerified: boolean;
  unit?: {
    unitNumber: string;
    floor: number;
    blockName: string;
  };
}

async function upsertUserWithUnit(input: SeedUserInput) {
  const passwordHash = await bcrypt.hash(input.password, 10);

  const user = await prisma.user.upsert({
    where: { phoneNumber: input.phoneNumber },
    update: {
      fullName: input.fullName,
      role: input.role,
      isVerified: input.isVerified,
    },
    create: {
      fullName: input.fullName,
      phoneNumber: input.phoneNumber,
      passwordHash,
      role: input.role,
      isVerified: input.isVerified,
    },
  });

  if (!input.unit) {
    return { user, unit: null };
  }

  const existingUnit = await prisma.unit.findFirst({
    where: {
      residentId: user.id,
      unitNumber: input.unit.unitNumber,
    },
  });

  const unit = existingUnit
    ? await prisma.unit.update({
        where: { id: existingUnit.id },
        data: {
          floor: input.unit.floor,
          blockName: input.unit.blockName,
        },
      })
    : await prisma.unit.create({
        data: {
          unitNumber: input.unit.unitNumber,
          floor: input.unit.floor,
          blockName: input.unit.blockName,
          residentId: user.id,
        },
      });

  return { user, unit };
}

async function main() {
  // 1. Manager
  const manager = await upsertUserWithUnit({
    fullName: "مهدی مرادی",
    phoneNumber: "09120000001",
    password: "123456",
    role: "MANAGER",
    isVerified: true,
  });

  // 2. Verified Resident 1 (Unit 402)
  const resident1 = await upsertUserWithUnit({
    fullName: "علی رضایی",
    phoneNumber: "09120000002",
    password: "123456",
    role: "RESIDENT",
    isVerified: true,
    unit: { unitNumber: "402", floor: 4, blockName: "بلوک A" },
  });

  // 3. Verified Resident 2 (Unit 105)
  const resident2 = await upsertUserWithUnit({
    fullName: "سارا احمدی",
    phoneNumber: "09120000003",
    password: "123456",
    role: "RESIDENT",
    isVerified: true,
    unit: { unitNumber: "105", floor: 1, blockName: "بلوک A" },
  });

  // 4. Verified Resident 3 (Unit 301)
  const resident3 = await upsertUserWithUnit({
    fullName: "رضا کریمی",
    phoneNumber: "09120000004",
    password: "123456",
    role: "RESIDENT",
    isVerified: true,
    unit: { unitNumber: "301", floor: 3, blockName: "بلوک A" },
  });

  // 5. Unverified Resident (Pending Approval Demo, Unit 204)
  await upsertUserWithUnit({
    fullName: "امیرمحمد سلیمانی",
    phoneNumber: "09120000005",
    password: "123456",
    role: "RESIDENT",
    isVerified: false,
    unit: { unitNumber: "204", floor: 2, blockName: "بلوک A" },
  });

  // 6. Technicians

  const crew = [
    ["حسین فنی‌کار", "09120000006", "BOILER_ROOM"],
    ["حمید نادری", "09120000007", "PLUMBING"],
    ["محسن رستمی", "09120000008", "ELECTRICAL"],
    ["بهنام شریفی", "09120000009", "ELEVATOR"],
  ];
  for (const [fullName, phoneNumber, specialty] of crew) {
    const { user } = await upsertUserWithUnit({
      fullName,
      phoneNumber,
      password: "123456",
      role: "TECHNICIAN",
      isVerified: true,
    });
    await prisma.technician.upsert({
      where: { userId: user.id },
      create: { userId: user.id, specialty },
      update: {},
    });
  }

  // 7. Sample Tickets (covering all 4 lifecycle statuses)
  const tickets = [
    {
      trackingCode: "HS-1405-1042",
      unitId: resident1.unit!.id,
      residentId: resident1.user.id,
      category: "ELEVATOR",
      title: "توقف کابین در طبقه 4",
      description: "کابین آسانسور بین طبقه ۳ و ۴ متوقف شده و درب باز نمی‌شود.",
      status: "RECEIVED",
    },
    {
      trackingCode: "HS-1405-1041",
      unitId: resident2.unit!.id,
      residentId: resident2.user.id,
      category: "PLUMBING",
      title: "نشتی لوله آب پارکینگ",
      description: "از سقف پارکینگ نزدیک ستون ۴ نشتی آب مداوم وجود دارد.",
      status: "IN_REVIEW",
    },
    {
      trackingCode: "HS-1405-1043",
      unitId: resident1.unit!.id,
      residentId: resident1.user.id,
      category: "BOILER_ROOM",
      title: "تنظیم فشار پمپ موتورخانه",
      description:
        "فشار آب گرم واحدهای طبقه چهارم افت کرده و نیاز به بررسی و تنظیم پمپ موتورخانه دارد.",
      status: "TECHNICIAN_DISPATCHED",
    },
    {
      trackingCode: "HS-1405-1039",
      unitId: resident3.unit!.id,
      residentId: resident3.user.id,
      category: "ELECTRICAL",
      title: "خرابی روشنایی راهرو",
      description: "چراغ سقفی راهرو طبقه سوم خاموش شده و نیاز به تعویض دارد.",
      status: "RESOLVED",
    },
  ];

  const ticketMap = new Map<
    string,
    { id: number; residentId: number; trackingCode: string; title: string }
  >();

  for (const ticket of tickets) {
    const saved = await prisma.ticket.upsert({
      where: { trackingCode: ticket.trackingCode },
      update: {},
      create: ticket,
    });
    ticketMap.set(saved.trackingCode, {
      id: saved.id,
      residentId: saved.residentId,
      trackingCode: saved.trackingCode,
      title: saved.title,
    });
  }

  // 8. Sample Ticket Status Logs (idempotent per ticketId + fromStatus + toStatus)
  const now = Date.now();
  const hoursAgo = (hours: number) => new Date(now - hours * 60 * 60 * 1000);

  const statusLogSeeds: Array<{
    trackingCode: string;
    fromStatus: string | null;
    toStatus: string;
    note: string;
    changedById: number;
    createdAt: Date;
  }> = [
    // HS-1405-1042 (RECEIVED)
    {
      trackingCode: "HS-1405-1042",
      fromStatus: null,
      toStatus: "RECEIVED",
      note: "تیکت توسط ساکن ثبت شد.",
      changedById: resident1.user.id,
      createdAt: hoursAgo(2),
    },
    // HS-1405-1041 (IN_REVIEW)
    {
      trackingCode: "HS-1405-1041",
      fromStatus: null,
      toStatus: "RECEIVED",
      note: "تیکت توسط ساکن ثبت شد.",
      changedById: resident2.user.id,
      createdAt: hoursAgo(18),
    },
    {
      trackingCode: "HS-1405-1041",
      fromStatus: "RECEIVED",
      toStatus: "IN_REVIEW",
      note: "بازرسی اولیه محل نشتی در پارکینگ انجام شد و در حال بررسی لوله اصلی هستیم.",
      changedById: manager.user.id,
      createdAt: hoursAgo(12),
    },
    // HS-1405-1043 (TECHNICIAN_DISPATCHED)
    {
      trackingCode: "HS-1405-1043",
      fromStatus: null,
      toStatus: "RECEIVED",
      note: "تیکت توسط ساکن ثبت شد.",
      changedById: resident1.user.id,
      createdAt: hoursAgo(26),
    },
    {
      trackingCode: "HS-1405-1043",
      fromStatus: "RECEIVED",
      toStatus: "IN_REVIEW",
      note: "گزارش افت فشار آب گرم بررسی شد و فشارسنج موتورخانه چک گردید.",
      changedById: manager.user.id,
      createdAt: hoursAgo(20),
    },
    {
      trackingCode: "HS-1405-1043",
      fromStatus: "IN_REVIEW",
      toStatus: "TECHNICIAN_DISPATCHED",
      note: "تکنسین تأسیسات برای تنظیم فشار پمپ و هواگیری مدار برای ساعت ۱۵ اعزام شد.",
      changedById: manager.user.id,
      createdAt: hoursAgo(6),
    },
    // HS-1405-1039 (RESOLVED)
    {
      trackingCode: "HS-1405-1039",
      fromStatus: null,
      toStatus: "RECEIVED",
      note: "تیکت توسط ساکن ثبت شد.",
      changedById: resident3.user.id,
      createdAt: hoursAgo(72),
    },
    {
      trackingCode: "HS-1405-1039",
      fromStatus: "RECEIVED",
      toStatus: "IN_REVIEW",
      note: "لامپ و ترانس راهرو طبقه سوم بررسی شد.",
      changedById: manager.user.id,
      createdAt: hoursAgo(60),
    },
    {
      trackingCode: "HS-1405-1039",
      fromStatus: "IN_REVIEW",
      toStatus: "TECHNICIAN_DISPATCHED",
      note: "تکنسین برق جهت تعویض پنل روشنایی هماهنگ شد.",
      changedById: manager.user.id,
      createdAt: hoursAgo(48),
    },
    {
      trackingCode: "HS-1405-1039",
      fromStatus: "TECHNICIAN_DISPATCHED",
      toStatus: "RESOLVED",
      note: "چراغ سقفی راهرو طبقه سوم تعویض و روشنایی تست شد.",
      changedById: manager.user.id,
      createdAt: hoursAgo(36),
    },
  ];

  for (const log of statusLogSeeds) {
    const ticket = ticketMap.get(log.trackingCode);
    if (!ticket) continue;

    const existingLog = await prisma.ticketStatusLog.findFirst({
      where: {
        ticketId: ticket.id,
        fromStatus: log.fromStatus,
        toStatus: log.toStatus,
      },
    });

    if (!existingLog) {
      await prisma.ticketStatusLog.create({
        data: {
          ticketId: ticket.id,
          fromStatus: log.fromStatus,
          toStatus: log.toStatus,
          note: log.note,
          changedById: log.changedById,
          createdAt: log.createdAt,
        },
      });
    }
  }

  const boiler = ticketMap.get("HS-1405-1043")!;
  const electrician = ticketMap.get("HS-1405-1039")!;
  for (const [ticket, phoneNumber, age] of [
    [boiler, "09120000006", 6],
    [electrician, "09120000008", 48],
  ] as const) {
    const technician = await prisma.user.findUniqueOrThrow({
      where: { phoneNumber },
    });
    await prisma.workOrder.upsert({
      where: { ticketId: ticket.id },
      update: {},
      create: {
        ticketId: ticket.id,
        technicianId: technician.id,
        assignedById: manager.user.id,
        assignedAt: hoursAgo(age),
        note:
          ticket === boiler
            ? "فشار مدار آب گرم را کنترل کنید."
            : "روشنایی راهرو را بررسی کنید.",
      },
    });
  }
  await prisma.repairReport.upsert({
    where: { ticketId: electrician.id },
    update: {},
    create: {
      ticketId: electrician.id,
      actions: "تعویض چراغ سقفی و آزمایش روشنایی راهرو",
      parts: "یک عدد پنل سقفی ۱۸ وات",
      costToman: 420000,
      submittedAt: hoursAgo(38),
      confirmedAt: hoursAgo(36),
      confirmedById: manager.user.id,
    },
  });

  // 9. Sample Notifications (idempotent per userId + ticketId + type)
  const receivedTicket = ticketMap.get("HS-1405-1042");
  const dispatchedTicket = ticketMap.get("HS-1405-1043");

  const notificationSeeds: Array<{
    userId: number;
    ticketId: number;
    type: "NEW_TICKET" | "STATUS_CHANGED";
    title: string;
    message: string;
    isRead: boolean;
    createdAt: Date;
  }> = [];

  if (receivedTicket) {
    notificationSeeds.push({
      userId: manager.user.id,
      ticketId: receivedTicket.id,
      type: "NEW_TICKET",
      title: "ثبت تیکت خرابی جدید",
      message: `تیکت جدید ${receivedTicket.trackingCode} توسط واحد 402 ثبت شد: ${receivedTicket.title}`,
      isRead: false,
      createdAt: hoursAgo(2),
    });
  }

  if (dispatchedTicket) {
    notificationSeeds.push({
      userId: resident1.user.id,
      ticketId: dispatchedTicket.id,
      type: "STATUS_CHANGED",
      title: "به‌روزرسانی وضعیت تیکت",
      message: `وضعیت تیکت ${dispatchedTicket.trackingCode} (${dispatchedTicket.title}) به «اعزام تکنسین» تغییر یافت.`,
      isRead: false,
      createdAt: hoursAgo(6),
    });
  }

  for (const notif of notificationSeeds) {
    const existingNotif = await prisma.notification.findFirst({
      where: {
        userId: notif.userId,
        ticketId: notif.ticketId,
        type: notif.type,
      },
    });

    if (!existingNotif) {
      await prisma.notification.create({
        data: notif,
      });
    }
  }

  console.log("Seed completed successfully.");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
