import { NextResponse } from "next/server";
import { getBackendApiBaseUrl } from "@/lib/api/config";
import { clearSessionCookie, getSessionToken } from "@/lib/auth/session";

export async function GET(): Promise<NextResponse> {
  const token = await getSessionToken();
  if (!token) {
    return NextResponse.json(
      { detail: "Not authenticated", code: "unauthorized" },
      { status: 401 },
    );
  }

  try {
    const backendRes = await fetch(`${getBackendApiBaseUrl()}/auth/me`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });

    const data = await backendRes.json().catch(() => ({
      detail: "Unable to parse profile response.",
      code: "bad_gateway",
    }));

    const response = NextResponse.json(data, { status: backendRes.status });
    if (backendRes.status === 401) {
      clearSessionCookie(response);
    }
    return response;
  } catch {
    return NextResponse.json(
      { detail: "Cannot reach authentication service.", code: "backend_unreachable" },
      { status: 503 },
    );
  }
}
