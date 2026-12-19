import { NextResponse } from "next/server";
import { getBackendApiBaseUrl } from "@/lib/api/config";
import { attachSessionCookie } from "@/lib/auth/session";
import type { TokenResponse, UserResponse } from "@/types/api";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = (await request.json()) as {
      phone?: string;
      password?: string;
      [key: string]: unknown;
    };

    const registerRes = await fetch(`${getBackendApiBaseUrl()}/auth/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });

    const registerData = await registerRes.json().catch(() => ({
      detail: "Unable to parse registration response.",
      code: "bad_gateway",
    }));

    if (!registerRes.ok) {
      return NextResponse.json(registerData, { status: registerRes.status });
    }

    const createdUser = registerData as UserResponse;

    // Automatically log the newly registered user in to establish an HttpOnly session
    const loginRes = await fetch(`${getBackendApiBaseUrl()}/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ phone: body.phone, password: body.password }),
      cache: "no-store",
    });

    if (loginRes.ok) {
      const tokenData = (await loginRes.json()) as TokenResponse;
      const response = NextResponse.json(
        { user: tokenData.user, authenticated: true },
        { status: 201 },
      );
      attachSessionCookie(response, tokenData.access_token, tokenData.expires_in);
      return response;
    }

    return NextResponse.json(
      { user: createdUser, authenticated: false },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      {
        detail: "Cannot reach registration service. Verify the backend server is running.",
        code: "backend_unreachable",
      },
      { status: 503 },
    );
  }
}
