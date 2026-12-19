import type { ApiErrorPayload, ValidationErrorDetail } from "@/types/api";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly detail: string;
  readonly errors?: ValidationErrorDetail[];

  constructor(
    status: number,
    detail: string,
    code = "api_error",
    errors?: ValidationErrorDetail[],
  ) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.detail = detail;
    this.errors = errors;
  }
}

export function isApiErrorPayload(value: unknown): value is ApiErrorPayload {
  return (
    typeof value === "object" &&
    value !== null &&
    "detail" in value &&
    typeof (value as { detail: unknown }).detail === "string"
  );
}

export function formatApiErrorMessage(error: unknown, fallback = "Unable to complete request."): string {
  if (error instanceof ApiError) {
    if (error.errors && error.errors.length > 0) {
      const messages = error.errors.map((err) => {
        const field = err.loc.slice(1).join(".");
        return field ? `${field}: ${err.msg}` : err.msg;
      });
      return messages.join(" ");
    }
    return error.detail;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}
