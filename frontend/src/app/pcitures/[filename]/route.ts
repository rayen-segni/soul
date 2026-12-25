import { NextRequest, NextResponse } from "next/server";
import { getBackendOrigin } from "@/lib/api/config";

const SAFE_FILENAME_RE = /^[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp|gif)$/i;

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ filename: string }> },
): Promise<NextResponse> {
  const { filename } = await context.params;
  if (!SAFE_FILENAME_RE.test(filename) || filename.includes("..")) {
    return NextResponse.json(
      { detail: "Invalid picture filename.", code: "bad_request" },
      { status: 400 },
    );
  }

  try {
    const backendRes = await fetch(
      `${getBackendOrigin()}/pcitures/${encodeURIComponent(filename)}`,
      { cache: "no-store" },
    );

    if (!backendRes.ok) {
      return new NextResponse(null, { status: backendRes.status });
    }

    const contentType = backendRes.headers.get("content-type") ?? "application/octet-stream";
    const buffer = await backendRes.arrayBuffer();
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json(
      {
        detail: "Cannot reach the backend server to load product picture.",
        code: "backend_unreachable",
      },
      { status: 503 },
    );
  }
}
