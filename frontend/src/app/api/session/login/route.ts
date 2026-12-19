import { NextResponse } from "next/server";
import { getBackendApiBaseUrl } from "@/lib/api/config";
import { attachSessionCookie } from "@/lib/auth/session";
import type { TokenResponse } from "@/types/api";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = await request.json();
    const backendRes = await fetch(`${getBackendApiBaseUrl()}/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });

    const data = await backendRes.json().catch(() => ({
      detail: "Unable to parse authentication response.",
      code: "bad_gateway",
    }));

    if (!backendRes.ok) {
      return NextResponse.json(data, { status: backendRes.status });
    }

    const tokenData = data as TokenResponse;
    const response = NextResponse.json(
      {
        user: tokenData.user,
        expires_in: tokenData.expires_in,
      },
      { status: 200 },
    );
    attachSessionCookie(response, tokenData.access_token, tokenData.expires_in);
    return response;
  } catch {
    return NextResponse.json(
      {
        detail: "Cannot reach authentication service. Verify the backend server is running.",
        code: "backend_unreachable",
      },
      { status: 503 },
    );
  }
}
