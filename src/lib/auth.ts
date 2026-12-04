import { SignJWT, jwtVerify } from "jose";
import type { NextRequest, NextResponse } from "next/server";
import {
  ROLES,
  ROLE_DASHBOARD_ROUTES,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  type UserRole,
} from "./constants";

export interface SessionPayload {
  userId: number;
  role: UserRole;
  fullName: string;
  isVerified: boolean;
}

const VALID_ROLES = new Set<string>(Object.values(ROLES));

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET environment variable is not defined");
  }
  return new TextEncoder().encode(secret);
}

/**
 * Signs a 7-day HS256 JWT containing the authenticated user's session claims.
 */
export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    userId: payload.userId,
    role: payload.role,
    fullName: payload.fullName,
    isVerified: payload.isVerified,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getJwtSecret());
}

/**
 * Verifies an HS256 JWT and returns typed session claims, or null if invalid/expired.
 */
export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret(), {
      algorithms: ["HS256"],
    });

    if (
      typeof payload.userId !== "number" ||
      typeof payload.role !== "string" ||
      !VALID_ROLES.has(payload.role) ||
      typeof payload.fullName !== "string" ||
      typeof payload.isVerified !== "boolean"
    ) {
      return null;
    }

    return {
      userId: payload.userId,
      role: payload.role as UserRole,
      fullName: payload.fullName,
      isVerified: payload.isVerified,
    };
  } catch {
    return null;
  }
}

export async function getSessionFromRequest(
  request: NextRequest
): Promise<SessionPayload | null> {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export function setSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
    secure: process.env.NODE_ENV === "production",
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure: process.env.NODE_ENV === "production",
  });
}

export function getDashboardPathForRole(role: UserRole): string {
  return ROLE_DASHBOARD_ROUTES[role];
}

export function isSessionActiveForApp(session: SessionPayload | null): boolean {
  if (!session) return false;
  if (session.role === ROLES.RESIDENT && !session.isVerified) return false;
  return true;
}
