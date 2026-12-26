import { buildQueryString } from "@/lib/api/config";
import { ApiError, isApiErrorPayload } from "@/lib/api/errors";
import type {
  AuthenticatedOrderCreateRequest,
  BrowserPushSubscription,
  FeedbackCreateRequest,
  FeedbackQueryParams,
  FeedbackResponse,
  FeedbackUpdateRequest,
  GuestOrderCreateRequest,
  LoginRequest,
  OrderQueryParams,
  OrderResponse,
  OrderUpdateRequest,
  PaginatedResponse,
  ProductCreateRequest,
  ProductQueryParams,
  ProductResponse,
  ProductUpdateRequest,
  RegisterRequest,
  UserCreateRequest,
  UserResponse,
  UserUpdateRequest,
  WaitlistEntryCreateRequest,
  WaitlistEntryResponse,
} from "@/types/api";

async function parseResponse<T>(res: Response): Promise<T> {
  if (res.status === 204) {
    return undefined as T;
  }

  let data: unknown = null;
  const contentType = res.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    data = await res.json();
  } else {
    const text = await res.text();
    data = text ? { detail: text, code: "http_error" } : null;
  }

  if (!res.ok) {
    if (isApiErrorPayload(data)) {
      throw new ApiError(res.status, data.detail, data.code, data.errors);
    }
    throw new ApiError(res.status, `Request failed with status ${res.status}.`);
  }

  return data as T;
}

async function request<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (options.body && !(options.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: "same-origin",
  });

  return parseResponse<T>(res);
}

/* ==========================================================================
 * Session Authentication (HttpOnly cookie managed by /api/session/*)
 * ========================================================================== */

export const authApi = {
  async login(payload: LoginRequest): Promise<{ user: UserResponse; expires_in: number }> {
    return request<{ user: UserResponse; expires_in: number }>("/api/session/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  async register(
    payload: RegisterRequest,
  ): Promise<{ user: UserResponse; authenticated: boolean }> {
    return request<{ user: UserResponse; authenticated: boolean }>("/api/session/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  async logout(): Promise<void> {
    await request<void>("/api/session/logout", { method: "POST" });
  },
  async me(): Promise<UserResponse | null> {
    try {
      return await request<UserResponse>("/api/session/me", { method: "GET" });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        return null;
      }
      throw err;
    }
  },
};

/* ==========================================================================
 * Domain APIs routed through same-origin BFF proxy (/api/proxy/*)
 * ========================================================================== */

export const productsApi = {
  list(params?: ProductQueryParams): Promise<PaginatedResponse<ProductResponse>> {
    const qs = buildQueryString(
      params as Record<string, string | number | boolean | null | undefined>,
    );
    return request<PaginatedResponse<ProductResponse>>(`/api/proxy/products${qs}`);
  },
  get(productId: string): Promise<ProductResponse> {
    return request<ProductResponse>(`/api/proxy/products/${encodeURIComponent(productId)}`);
  },
  create(payload: ProductCreateRequest): Promise<ProductResponse> {
    return request<ProductResponse>("/api/proxy/products", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  update(productId: string, payload: ProductUpdateRequest): Promise<ProductResponse> {
    return request<ProductResponse>(`/api/proxy/products/${encodeURIComponent(productId)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  remove(productId: string): Promise<void> {
    return request<void>(`/api/proxy/products/${encodeURIComponent(productId)}`, {
      method: "DELETE",
    });
  },
  uploadPicture(productId: string, file: File): Promise<ProductResponse> {
    const formData = new FormData();
    formData.append("file", file);
    return request<ProductResponse>(`/api/proxy/products/${encodeURIComponent(productId)}/picture`, {
      method: "POST",
      body: formData,
    });
  },
  deletePicture(productId: string): Promise<ProductResponse> {
    return request<ProductResponse>(`/api/proxy/products/${encodeURIComponent(productId)}/picture`, {
      method: "DELETE",
    });
  },
};

export const ordersApi = {
  createAuthenticated(payload: AuthenticatedOrderCreateRequest): Promise<OrderResponse> {
    return request<OrderResponse>("/api/proxy/orders", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  createGuest(payload: GuestOrderCreateRequest): Promise<OrderResponse> {
    return request<OrderResponse>("/api/proxy/orders/guest", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  list(params?: OrderQueryParams): Promise<PaginatedResponse<OrderResponse>> {
    const qs = buildQueryString(
      params as Record<string, string | number | boolean | null | undefined>,
    );
    return request<PaginatedResponse<OrderResponse>>(`/api/proxy/orders${qs}`);
  },
  get(orderId: string): Promise<OrderResponse> {
    return request<OrderResponse>(`/api/proxy/orders/${encodeURIComponent(orderId)}`);
  },
  update(orderId: string, payload: OrderUpdateRequest): Promise<OrderResponse> {
    return request<OrderResponse>(`/api/proxy/orders/${encodeURIComponent(orderId)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  remove(orderId: string): Promise<void> {
    return request<void>(`/api/proxy/orders/${encodeURIComponent(orderId)}`, {
      method: "DELETE",
    });
  },
};

export const waitlistApi = {
  create(payload: WaitlistEntryCreateRequest): Promise<WaitlistEntryResponse> {
    return request<WaitlistEntryResponse>("/api/proxy/waitlist", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  list(params?: {
    product_id?: string;
    page?: number;
    page_size?: number;
  }): Promise<PaginatedResponse<WaitlistEntryResponse>> {
    const qs = buildQueryString(
      params as Record<string, string | number | boolean | null | undefined>,
    );
    return request<PaginatedResponse<WaitlistEntryResponse>>(`/api/proxy/waitlist${qs}`);
  },
};

export const notificationsApi = {
  getPushPublicKey(): Promise<{ public_key: string | null }> {
    return request<{ public_key: string | null }>(
      "/api/proxy/notifications/push/public-key",
    );
  },
  registerPushSubscription(payload: BrowserPushSubscription): Promise<void> {
    return request<void>("/api/proxy/notifications/push/subscriptions", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
};

export const usersApi = {
  list(params?: {
    role?: string;
    is_active?: boolean;
    page?: number;
    page_size?: number;
  }): Promise<PaginatedResponse<UserResponse>> {
    const qs = buildQueryString(
      params as Record<string, string | number | boolean | null | undefined>,
    );
    return request<PaginatedResponse<UserResponse>>(`/api/proxy/users${qs}`);
  },
  get(userId: string): Promise<UserResponse> {
    return request<UserResponse>(`/api/proxy/users/${encodeURIComponent(userId)}`);
  },
  create(payload: UserCreateRequest): Promise<UserResponse> {
    return request<UserResponse>("/api/proxy/users", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  update(userId: string, payload: UserUpdateRequest): Promise<UserResponse> {
    return request<UserResponse>(`/api/proxy/users/${encodeURIComponent(userId)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  remove(userId: string): Promise<void> {
    return request<void>(`/api/proxy/users/${encodeURIComponent(userId)}`, {
      method: "DELETE",
    });
  },
};

export const feedbacksApi = {
  list(params?: FeedbackQueryParams): Promise<PaginatedResponse<FeedbackResponse>> {
    const qs = buildQueryString(
      params as Record<string, string | number | boolean | null | undefined>,
    );
    return request<PaginatedResponse<FeedbackResponse>>(`/api/proxy/feedbacks${qs}`);
  },
  get(feedbackId: string): Promise<FeedbackResponse> {
    return request<FeedbackResponse>(`/api/proxy/feedbacks/${encodeURIComponent(feedbackId)}`);
  },
  create(payload: FeedbackCreateRequest): Promise<FeedbackResponse> {
    return request<FeedbackResponse>("/api/proxy/feedbacks", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  update(feedbackId: string, payload: FeedbackUpdateRequest): Promise<FeedbackResponse> {
    return request<FeedbackResponse>(`/api/proxy/feedbacks/${encodeURIComponent(feedbackId)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  remove(feedbackId: string): Promise<void> {
    return request<void>(`/api/proxy/feedbacks/${encodeURIComponent(feedbackId)}`, {
      method: "DELETE",
    });
  },
};
