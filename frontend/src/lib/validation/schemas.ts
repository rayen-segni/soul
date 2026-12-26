import { z } from "zod";

const PHONE_CLEAN_RE = /[\s\-().]+/g;
const PHONE_VALID_RE = /^\+?[0-9]{8,15}$/;

export const phoneSchema = z
  .string()
  .trim()
  .transform((val) => val.replace(PHONE_CLEAN_RE, ""))
  .refine((val) => PHONE_VALID_RE.test(val), {
    message: "Enter a valid phone number (8 to 15 digits, optional leading +).",
  });

export const loginSchema = z.object({
  phone: phoneSchema,
  password: z.string().min(1, "Password is required.").max(128),
});

export const registerSchema = z.object({
  first_name: z.string().trim().min(1, "First name is required.").max(100),
  last_name: z.string().trim().min(1, "Last name is required.").max(100),
  age: z.coerce.number().int().min(13, "Age must be at least 13.").max(120, "Age must be 120 or less."),
  phone: phoneSchema,
  home_address: z.string().trim().min(1, "Home address is required.").max(1000),
  password: z.string().min(8, "Password must be at least 8 characters.").max(128),
});

export const profileUpdateSchema = z.object({
  first_name: z.string().trim().min(1, "First name is required.").max(100),
  last_name: z.string().trim().min(1, "Last name is required.").max(100),
  age: z.coerce.number().int().min(13).max(120),
  phone: phoneSchema,
  home_address: z.string().trim().min(1, "Home address is required.").max(1000),
});

export const authenticatedOrderSchema = z.object({
  delivery_number: phoneSchema,
  delivery_address: z.string().trim().min(1, "Delivery address is required.").max(1000),
});

export const guestCustomerSchema = z.object({
  first_name: z.string().trim().min(1, "First name is required.").max(100),
  last_name: z.string().trim().min(1, "Last name is required.").max(100),
  age: z.coerce.number().int().min(13, "Age must be at least 13.").max(120, "Age must be 120 or less."),
  phone: phoneSchema,
  delivery_address: z.string().trim().min(1, "Delivery address is required.").max(1000),
});

export const feedbackSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Feedback message cannot be empty.")
    .max(2000, "Feedback cannot exceed 2000 characters."),
  rating: z.union([z.literal(""), z.coerce.number().int().min(1).max(5)]).optional(),
  product_id: z.string().optional(),
});

export const productFormSchema = z.object({
  reference: z.string().trim().min(1, "Reference is required.").max(64),
  name: z.string().trim().min(1, "Name is required.").max(200),
  unit_price: z
    .string()
    .trim()
    .refine((val) => {
      const n = Number(val);
      return Number.isFinite(n) && n > 0;
    }, "Unit price must be positive."),
  quantity: z.coerce.number().int().min(0, "Quantity cannot be negative."),
  available_colors: z.string().trim().min(1, "Enter at least one color (comma-separated)."),
  available_sizes: z.string().trim().min(1, "Enter at least one size (comma-separated)."),
  description: z.string().max(5000).optional(),
  is_active: z.boolean().default(true),
  order_type: z.enum(["PRE_ORDER", "WAITLIST", "ORDER"]),
  is_customizable: z.boolean(),
  customization_opens_at: z.string().optional(),
}).superRefine((product, context) => {
  if (!product.is_customizable && product.order_type !== "WAITLIST") {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["is_customizable"],
      message: "Only waitlist products can have customization disabled.",
    });
  }
  if (
    product.order_type === "WAITLIST" &&
    !product.is_customizable &&
    !product.customization_opens_at
  ) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["customization_opens_at"],
      message: "Choose an opening date when customization is disabled.",
    });
  }
});

export const waitlistSignupSchema = z.object({
  first_name: z.string().trim().min(1, "First name is required.").max(100),
  last_name: z.string().trim().min(1, "Last name is required.").max(100),
  phone: phoneSchema,
});
