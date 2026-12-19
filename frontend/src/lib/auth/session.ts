import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { getBackendApiBaseUrl } from "@/lib/api/config";
import type { UserResponse } from "@/types/api";

export const SESSION_COOKIE_NAME = "soul_session_token";

export function shouldUseSecureCookie(): boolean {
  return process.env.AUTH_COOKIE_SECURE === "true";
}

export function attachSessionCookie(
  response: NextResponse,
  accessToken: string,
  maxAgeSeconds: number,
): void {
  response.cookies.set(SESSION_COOKIE_NAME, accessToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: shouldUseSecureCookie(),
    maxAge: maxAgeSeconds,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: shouldUseSecureCookie(),
    maxAge: 0,
  });
}

export async function getSessionToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
}

export async function getServerCurrentUser(): Promise<UserResponse | null> {
  const token = await getSessionToken();
  if (!token) return null;

  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/auth/me`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (!res.ok) {
      return null;
    }

    return (await res.json()) as UserResponse;
  } catch {
    return null;
  }
}
