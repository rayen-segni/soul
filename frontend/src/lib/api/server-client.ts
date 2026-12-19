import { buildQueryString, getBackendApiBaseUrl } from "@/lib/api/config";
import { ApiError, isApiErrorPayload } from "@/lib/api/errors";
import type {
  FeedbackQueryParams,
  FeedbackResponse,
  OrderQueryParams,
  OrderResponse,
  PaginatedResponse,
  ProductQueryParams,
  ProductResponse,
  UserResponse,
} from "@/types/api";

interface ServerFetchOptions {
  token?: string | null;
  revalidate?: number | false;
}

export async function serverBackendGet<T>(
  path: string,
  options: ServerFetchOptions = {},
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const res = await fetch(`${getBackendApiBaseUrl()}${path}`, {
    method: "GET",
    headers,
    cache: options.revalidate === false ? "no-store" : undefined,
    next: typeof options.revalidate === "number" ? { revalidate: options.revalidate } : undefined,
  });

  if (!res.ok) {
    let payload: unknown = null;
    try {
      payload = await res.json();
    } catch {
      // non-JSON response
    }
    if (isApiErrorPayload(payload)) {
      throw new ApiError(res.status, payload.detail, payload.code, payload.errors);
    }
    throw new ApiError(res.status, `Backend request failed (${res.status}).`);
  }

  return (await res.json()) as T;
}

export async function fetchPublicProducts(
  params?: ProductQueryParams,
  revalidate: number | false = 60,
): Promise<PaginatedResponse<ProductResponse>> {
  const qs = buildQueryString(
    params as Record<string, string | number | boolean | null | undefined>,
  );
  return serverBackendGet<PaginatedResponse<ProductResponse>>(`/products${qs}`, {
    revalidate,
  });
}

export async function fetchPublicProduct(
  productId: string,
  revalidate: number | false = 60,
): Promise<ProductResponse> {
  return serverBackendGet<ProductResponse>(`/products/${encodeURIComponent(productId)}`, {
    revalidate,
  });
}

export async function fetchPublicFeedbacks(
  params?: FeedbackQueryParams,
  revalidate: number | false = 30,
): Promise<PaginatedResponse<FeedbackResponse>> {
  const qs = buildQueryString(
    params as Record<string, string | number | boolean | null | undefined>,
  );
  return serverBackendGet<PaginatedResponse<FeedbackResponse>>(`/feedbacks${qs}`, {
    revalidate,
  });
}

export async function fetchServerOrders(
  token: string,
  params?: OrderQueryParams,
): Promise<PaginatedResponse<OrderResponse>> {
  const qs = buildQueryString(
    params as Record<string, string | number | boolean | null | undefined>,
  );
  return serverBackendGet<PaginatedResponse<OrderResponse>>(`/orders${qs}`, {
    token,
    revalidate: false,
  });
}

export async function fetchServerOrder(
  token: string,
  orderId: string,
): Promise<OrderResponse> {
  return serverBackendGet<OrderResponse>(`/orders/${encodeURIComponent(orderId)}`, {
    token,
    revalidate: false,
  });
}

export async function fetchServerUsers(
  token: string,
  page = 1,
  pageSize = 50,
): Promise<PaginatedResponse<UserResponse>> {
  return serverBackendGet<PaginatedResponse<UserResponse>>(
    `/users?page=${page}&page_size=${pageSize}`,
    { token, revalidate: false },
  );
}
