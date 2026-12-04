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
  await upsertUserWithUnit({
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

  // 6. Technician
  await upsertUserWithUnit({
    fullName: "حسین فنی‌کار",
    phoneNumber: "09120000006",
    password: "123456",
    role: "TECHNICIAN",
    isVerified: true,
  });

  // 7. Sample Tickets
  const tickets = [
    {
      trackingCode: "HS-1405-1042",
      unitId: resident1.unit!.id,
      residentId: resident1.user.id,
      category: "ELEVATOR",
      title: "توقف کابین در طبقه 4",
      description:
        "کابین آسانسور بین طبقه ۳ و ۴ متوقف شده و درب باز نمی‌شود.",
      status: "RECEIVED",
    },
    {
      trackingCode: "HS-1405-1041",
      unitId: resident2.unit!.id,
      residentId: resident2.user.id,
      category: "PLUMBING",
      title: "نشتی لوله آب پارکینگ",
      description:
        "از سقف پارکینگ نزدیک ستون ۴ نشتی آب مداوم وجود دارد.",
      status: "IN_REVIEW",
    },
    {
      trackingCode: "HS-1405-1039",
      unitId: resident3.unit!.id,
      residentId: resident3.user.id,
      category: "ELECTRICAL",
      title: "خرابی روشنایی راهرو",
      description:
        "چراغ سقفی راهرو طبقه سوم خاموش شده و نیاز به تعویض دارد.",
      status: "RESOLVED",
    },
  ];

  for (const ticket of tickets) {
    await prisma.ticket.upsert({
      where: { trackingCode: ticket.trackingCode },
      update: {
        title: ticket.title,
        category: ticket.category,
        description: ticket.description,
        status: ticket.status,
      },
      create: ticket,
    });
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
