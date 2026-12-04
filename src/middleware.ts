import { NextResponse, type NextRequest } from "next/server";
import {
  getDashboardPathForRole,
  getSessionFromRequest,
  isSessionActiveForApp,
} from "@/lib/auth";
import { ROLES } from "@/lib/constants";

const PUBLIC_EXACT_ROUTES = new Set([
  "/login",
  "/register",
  "/offline",
  "/manifest.json",
  "/sw.js",
  "/favicon.ico",
  "/api/auth/login",
  "/api/auth/register",
]);

function isPublicRoute(pathname: string): boolean {
  if (PUBLIC_EXACT_ROUTES.has(pathname)) return true;
  if (pathname.startsWith("/icons/")) return true;
  if (pathname.startsWith("/_next/")) return true;
  return false;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/_next/") ||
    pathname.startsWith("/icons/") ||
    pathname === "/manifest.json" ||
    pathname === "/sw.js" ||
    pathname === "/favicon.ico" ||
    pathname === "/offline"
  ) {
    return NextResponse.next();
  }

  const session = await getSessionFromRequest(request);
  const activeSession = isSessionActiveForApp(session);

  if (pathname === "/api/auth/login" || pathname === "/api/auth/register") {
    return NextResponse.next();
  }

  // Always allow logout to clear cookie even if token is stale/expired
  if (pathname === "/api/auth/logout") {
    return NextResponse.next();
  }

  // Auth pages: redirect already-authenticated users to their role dashboard
  if (pathname === "/login" || pathname === "/register") {
    if (activeSession && session) {
      return NextResponse.redirect(
        new URL(getDashboardPathForRole(session.role), request.url)
      );
    }
    return NextResponse.next();
  }

  // Root redirects to role dashboard if authenticated, otherwise /login
  if (pathname === "/") {
    const target =
      activeSession && session ? getDashboardPathForRole(session.role) : "/login";
    return NextResponse.redirect(new URL(target, request.url));
  }

  // Protect API routes with JSON 401/403 responses
  if (pathname.startsWith("/api/")) {
    if (!session) {
      return NextResponse.json(
        { error: "احراز هویت انجام نشده است." },
        { status: 401 }
      );
    }

    if (pathname.startsWith("/api/manager") && session.role !== ROLES.MANAGER) {
      return NextResponse.json(
        { error: "دسترسی غیرمجاز است." },
        { status: 403 }
      );
    }

    return NextResponse.next();
  }

  if (isPublicRoute(pathname)) {
    return NextResponse.next();
  }

  // Role-protected UI routes
  if (pathname === "/resident" || pathname.startsWith("/resident/")) {
    if (!session) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    if (session.role !== ROLES.RESIDENT) {
      return NextResponse.redirect(
        new URL(getDashboardPathForRole(session.role), request.url)
      );
    }
    if (!session.isVerified) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    return NextResponse.next();
  }

  if (pathname === "/manager" || pathname.startsWith("/manager/")) {
    if (!session) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    if (session.role !== ROLES.MANAGER) {
      const fallback = activeSession
        ? getDashboardPathForRole(session.role)
        : "/login";
      return NextResponse.redirect(new URL(fallback, request.url));
    }
    return NextResponse.next();
  }

  if (pathname === "/technician" || pathname.startsWith("/technician/")) {
    if (!session) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    if (session.role !== ROLES.TECHNICIAN) {
      const fallback = activeSession
        ? getDashboardPathForRole(session.role)
        : "/login";
      return NextResponse.redirect(new URL(fallback, request.url));
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icons/|manifest\\.json|sw\\.js).*)",
  ],
};
