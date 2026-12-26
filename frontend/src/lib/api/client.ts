import { buildQueryString } from "@/lib/api/config";
import { ApiError, isApiErrorPayload } from "@/lib/api/errors";
import type {
  AuthenticatedOrderCreateRequest,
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
  ProductImageAngle,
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

function requestWithUploadProgress<T>(
  method: "POST" | "PATCH",
  url: string,
  body: FormData,
  onProgress: (progress: number) => void,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);
    xhr.withCredentials = true;
    xhr.setRequestHeader("Accept", "application/json");
    xhr.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) {
        onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      }
    });
    xhr.addEventListener("load", () => {
      let data: unknown = null;
      try {
        data = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        reject(new ApiError(xhr.status, "The server returned an invalid response."));
        return;
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        if (isApiErrorPayload(data)) {
          reject(new ApiError(xhr.status, data.detail, data.code, data.errors));
          return;
        }
        reject(new ApiError(xhr.status, `Request failed with status ${xhr.status}.`));
        return;
      }
      resolve(data as T);
    });
    xhr.addEventListener("error", () => {
      reject(new ApiError(503, "Cannot reach the backend API."));
    });
    xhr.addEventListener("abort", () => {
      reject(new ApiError(0, "The image upload was cancelled."));
    });
    xhr.send(body);
  });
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
  saveWithImages(
    productId: string | null,
    payload: ProductCreateRequest | ProductUpdateRequest,
    images: Partial<Record<ProductImageAngle, File>>,
    removedAngles: ProductImageAngle[],
    onProgress: (progress: number) => void,
  ): Promise<ProductResponse> {
    const formData = new FormData();
    formData.append("product_data", JSON.stringify(payload));
    for (const [angle, file] of Object.entries(images)) {
      if (!file) continue;
      formData.append("angles", angle);
      formData.append("images", file);
    }
    for (const angle of removedAngles) {
      formData.append("removed_angles", angle);
    }
    const url = productId
      ? `/api/proxy/products/${encodeURIComponent(productId)}/with-images`
      : "/api/proxy/products/with-images";
    return requestWithUploadProgress<ProductResponse>(
      productId ? "PATCH" : "POST",
      url,
      formData,
      onProgress,
    );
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
