import { NextRequest, NextResponse } from "next/server";
import { getBackendApiBaseUrl } from "@/lib/api/config";
import { clearSessionCookie, getSessionToken } from "@/lib/auth/session";

const ALLOWED_RESOURCE_PREFIXES = new Set([
  "products",
  "orders",
  "waitlist",
  "users",
  "feedbacks",
  "notifications",
]);

function isValidPathSegments(segments: string[]): boolean {
  if (segments.length === 0) return false;
  const first = segments[0];
  if (!first || !ALLOWED_RESOURCE_PREFIXES.has(first)) return false;
  return segments.every(
    (segment) =>
      segment.length > 0 &&
      segment !== "." &&
      segment !== ".." &&
      !segment.includes("\\") &&
      !segment.includes("?"),
  );
}

async function handleProxy(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
): Promise<NextResponse> {
  const { path } = await context.params;

  if (!isValidPathSegments(path)) {
    return NextResponse.json(
      { detail: "Invalid API resource path.", code: "forbidden" },
      { status: 403 },
    );
  }

  const targetPath = path.map(encodeURIComponent).join("/");
  const search = request.nextUrl.search;
  const targetUrl = `${getBackendApiBaseUrl()}/${targetPath}${search}`;

  const token = await getSessionToken();
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const hasBody = request.method !== "GET" && request.method !== "HEAD" && request.method !== "DELETE";
  let body: BodyInit | undefined;
  if (hasBody) {
    const incomingContentType = request.headers.get("content-type") ?? "";
    if (incomingContentType.toLowerCase().startsWith("multipart/form-data")) {
      const buffer = await request.arrayBuffer();
      if (buffer.byteLength > 0) {
        headers["Content-Type"] = incomingContentType;
        body = buffer;
      }
    } else {
      const rawText = await request.text();
      if (rawText) {
        headers["Content-Type"] = "application/json";
        body = rawText;
      }
    }
  }

  try {
    const backendRes = await fetch(targetUrl, {
      method: request.method,
      headers,
      body,
      cache: "no-store",
    });

    if (backendRes.status === 204) {
      return new NextResponse(null, { status: 204 });
    }

    const contentType = backendRes.headers.get("content-type") ?? "application/json";
    const text = await backendRes.text();
    const response = new NextResponse(text, {
      status: backendRes.status,
      headers: { "Content-Type": contentType },
    });

    if (backendRes.status === 401 && token) {
      clearSessionCookie(response);
    }

    return response;
  } catch {
    return NextResponse.json(
      {
        detail: "Cannot reach the backend API. Verify FastAPI is running and BACKEND_API_URL is set.",
        code: "backend_unreachable",
      },
      { status: 503 },
    );
  }
}

export const GET = handleProxy;
export const POST = handleProxy;
export const PATCH = handleProxy;
export const DELETE = handleProxy;
