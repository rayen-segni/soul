/**
 * TypeScript types mirroring the FastAPI backend Pydantic schemas.
 * Source of truth: ../backend/app/schemas/*.py and ../backend/docs/api.md
 */

export type UserRole = "ADMIN" | "USER";

export type OrderStatus = "PENDING" | "CONFIRMED" | "CANCELLED" | "COMPLETED";

export type ProductOrderType = "PRE_ORDER" | "WAITLIST" | "ORDER";

export type ProductSortField = "created_at" | "unit_price" | "name" | "quantity";

export type SortDirection = "asc" | "desc";

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

export interface ValidationErrorDetail {
  type: string;
  loc: Array<string | number>;
  msg: string;
}

export interface ApiErrorPayload {
  detail: string;
  code: string;
  errors?: ValidationErrorDetail[];
}

/* ===========================
 * Users & Auth
 * =========================== */

export interface UserResponse {
  id: string;
  first_name: string;
  last_name: string;
  age: number;
  phone: string;
  home_address: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface RegisterRequest {
  first_name: string;
  last_name: string;
  age: number;
  phone: string;
  home_address: string;
  password: string;
}

export interface LoginRequest {
  phone: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: UserResponse;
}

export interface UserCreateRequest {
  first_name: string;
  last_name: string;
  age: number;
  phone: string;
  home_address: string;
  password: string;
  role?: UserRole;
  is_active?: boolean;
}

export interface UserUpdateRequest {
  first_name?: string;
  last_name?: string;
  age?: number;
  phone?: string;
  home_address?: string;
  password?: string;
  role?: UserRole;
  is_active?: boolean;
}

/* ===========================
 * Products
 * =========================== */

export interface ProductResponse {
  id: string;
  reference: string;
  name: string;
  unit_price: string | null; // Hidden from public responses for waitlist products
  quantity: number;
  available_colors: string[];
  available_sizes: string[];
  description: string | null;
  image_url: string | null;
  images: ProductImage[];
  is_active: boolean;
  order_type: ProductOrderType;
  is_customizable: boolean;
  customization_opens_at: string | null;
  created_at: string;
  updated_at: string;
}

export type ProductImageAngle =
  | "front"
  | "back"
  | "left"
  | "right"
  | "detail"
  | "additional";

export interface ProductImage {
  angle: ProductImageAngle;
  url: string;
}

export interface ProductCreateRequest {
  reference: string;
  name: string;
  unit_price: string;
  quantity: number;
  available_colors: string[];
  available_sizes: string[];
  description?: string | null;
  image_url?: string | null;
  is_active?: boolean;
  order_type?: ProductOrderType;
  is_customizable?: boolean;
  customization_opens_at?: string | null;
}

export interface ProductUpdateRequest {
  reference?: string;
  name?: string;
  unit_price?: string;
  quantity?: number;
  available_colors?: string[];
  available_sizes?: string[];
  description?: string | null;
  image_url?: string | null;
  is_active?: boolean;
  order_type?: ProductOrderType;
  is_customizable?: boolean;
  customization_opens_at?: string | null;
}

export interface ProductQueryParams {
  search?: string;
  reference?: string;
  min_price?: string | number;
  max_price?: string | number;
  color?: string;
  size?: string;
  include_inactive?: boolean;
  sort_by?: ProductSortField;
  sort_order?: SortDirection;
  page?: number;
  page_size?: number;
}

/* ===========================
 * Orders (Preorders)
 * =========================== */

export interface AuthenticatedOrderCreateRequest {
  product_id: string;
  quantity: number;
  selected_color?: string | null;
  selected_size?: string | null;
  delivery_number?: string;
  delivery_address: string;
}

export interface GuestCustomerInfo {
  first_name: string;
  last_name: string;
  age: number;
  phone: string;
  delivery_address: string;
}

export interface GuestOrderCreateRequest {
  product_id: string;
  quantity: number;
  selected_color?: string | null;
  selected_size?: string | null;
  customer: GuestCustomerInfo;
}

export interface OrderUpdateRequest {
  status?: OrderStatus;
  delivery_address?: string;
  selected_color?: string | null;
  selected_size?: string | null;
}

export interface OrderResponse {
  id: string;
  user_id: string | null;
  product_id: string;
  quantity: number;
  unit_price: string;
  total_price: string;
  selected_color: string | null;
  selected_size: string | null;
  customer_first_name: string;
  customer_last_name: string;
  customer_age: number;
  customer_phone: string;
  delivery_number: string;
  delivery_address: string;
  status: OrderStatus;
  created_at: string;
  updated_at: string;
}

export interface OrderQueryParams {
  status?: OrderStatus;
  product_id?: string;
  user_id?: string;
  page?: number;
  page_size?: number;
}

/* ===========================
 * Waitlist
 * =========================== */

export interface WaitlistEntryCreateRequest {
  product_id: string;
  first_name: string;
  last_name: string;
  phone: string;
  selected_color?: string | null;
  selected_size?: string | null;
}

export interface WaitlistEntryResponse {
  id: string;
  product_id: string;
  product_name: string;
  product_reference: string;
  user_id: string | null;
  first_name: string;
  last_name: string;
  phone: string;
  delivery_number: string;
  selected_color: string | null;
  selected_size: string | null;
  created_at: string;
}

/* ===========================
 * Feedbacks
 * =========================== */

export interface FeedbackCreateRequest {
  product_id?: string | null;
  content: string;
  rating?: number | null;
}

export interface FeedbackUpdateRequest {
  content?: string;
  rating?: number | null;
}

export interface FeedbackResponse {
  id: string;
  user_id: string | null;
  product_id: string | null;
  content: string;
  rating: number | null;
  is_anonymous: boolean;
  created_at: string;
  updated_at: string;
}

export interface FeedbackQueryParams {
  product_id?: string;
  user_id?: string;
  rating?: number;
  page?: number;
  page_size?: number;
}
