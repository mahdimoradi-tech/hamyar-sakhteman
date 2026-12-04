import crypto from "node:crypto";
import { prisma } from "./prisma";

const TRACKING_PREFIX = "HS-1405";

/**
 * Generates a unique tracking code in the format HS-1405-XXXX.
 * Retries against the database to prevent collisions.
 */
export async function generateUniqueTrackingCode(): Promise<string> {
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const suffix = crypto.randomInt(1000, 10000);
    const candidate = `${TRACKING_PREFIX}-${suffix}`;

    const existing = await prisma.ticket.findUnique({
      where: { trackingCode: candidate },
      select: { id: true },
    });

    if (!existing) {
      return candidate;
    }
  }

  throw new Error("امکان تولید کد رهگیری یکتا در حال حاضر وجود ندارد.");
}
