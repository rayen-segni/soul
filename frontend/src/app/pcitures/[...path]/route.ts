import { NextRequest, NextResponse } from "next/server";
import { getBackendOrigin } from "@/lib/api/config";

const SAFE_FILENAME_RE = /^[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp|gif)$/i;
const SAFE_PRODUCT_DIRECTORY_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_PRODUCT_IMAGE_RE =
  /^(front|back|left|right|detail|additional)-[a-f0-9]{32}\.(jpg|png|webp|gif)$/i;

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
): Promise<NextResponse> {
  const { path } = await context.params;
  const isLegacyImage =
    path.length === 1 &&
    SAFE_FILENAME_RE.test(path[0] ?? "") &&
    !path[0]?.includes("..");
  const isProductImage =
    path.length === 2 &&
    SAFE_PRODUCT_DIRECTORY_RE.test(path[0] ?? "") &&
    SAFE_PRODUCT_IMAGE_RE.test(path[1] ?? "");
  if (!isLegacyImage && !isProductImage) {
    return NextResponse.json(
      { detail: "Invalid picture path.", code: "bad_request" },
      { status: 400 },
    );
  }

  try {
    const backendRes = await fetch(
      `${getBackendOrigin()}/pcitures/${path.map(encodeURIComponent).join("/")}`,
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
