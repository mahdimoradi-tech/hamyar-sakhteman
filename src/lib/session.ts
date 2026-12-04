import { cookies } from "next/headers";
import { verifySessionToken, type SessionPayload } from "./auth";
import { SESSION_COOKIE_NAME } from "./constants";

/**
 * Reads and verifies the current session cookie inside Server Components or Route Handlers.
 */
export async function getServerSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}
