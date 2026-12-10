import "server-only";

import crypto from "node:crypto";
import { cookies, headers } from "next/headers";

export const CSRF_COOKIE_NAME = "artvault_csrf";
export const CSRF_HEADER_NAME = "x-csrf-token";

export async function getCsrfToken(): Promise<string> {
  const cookieStore = await cookies();
  const cookieToken = cookieStore.get(CSRF_COOKIE_NAME)?.value;
  if (cookieToken) return cookieToken;
  const headerStore = await headers();
  const headerToken = headerStore.get(CSRF_HEADER_NAME);
  if (headerToken) return headerToken;
  return "";
}

export async function validateCsrfToken(formToken: string): Promise<boolean> {
  const cookieStore = await cookies();
  const cookieToken = cookieStore.get(CSRF_COOKIE_NAME)?.value;
  const expected = cookieToken ?? (await headers()).get(CSRF_HEADER_NAME);
  if (!expected || !formToken) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(formToken);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
