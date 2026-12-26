"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import Image from "next/image";
import { ImagePlus, Trash2, X } from "lucide-react";
import { AdminModal } from "@/features/admin/AdminModal";
import { Button } from "@/components/ui/Button";
import { Input, Textarea } from "@/components/ui/Field";
import { ProductOrderTypeSelect } from "@/features/admin/ProductOrderTypeSelect";
import { PRODUCT_IMAGE_ANGLE_LABELS, PRODUCT_IMAGE_ANGLES } from "@/config/media";
import type {
  ProductImageAngle,
  ProductOrderType,
  ProductResponse,
} from "@/types/api";

export interface ProductFormValues {
  reference: string;
  name: string;
  unit_price: string;
  quantity: string;
  available_colors: string;
  available_sizes: string;
  description: string;
  is_active: boolean;
  order_type: ProductOrderType;
  is_customizable: boolean;
  customization_opens_at: string;
}

export interface ProductImageDraft {
  url: string | null;
  file: File | null;
  remove: boolean;
}

export type ProductImageDrafts = Record<ProductImageAngle, ProductImageDraft>;

export function createEmptyProductImages(): ProductImageDrafts {
  return {
    front: { url: null, file: null, remove: false },
    back: { url: null, file: null, remove: false },
    left: { url: null, file: null, remove: false },
    right: { url: null, file: null, remove: false },
    detail: { url: null, file: null, remove: false },
    additional: { url: null, file: null, remove: false },
  };
}

export function productImageDrafts(product: ProductResponse): ProductImageDrafts {
  const drafts = createEmptyProductImages();
  for (const image of product.images ?? []) {
    drafts[image.angle] = { url: image.url, file: null, remove: false };
  }
  if (!drafts.front.url && product.image_url) {
    drafts.front = { url: product.image_url, file: null, remove: false };
  }
  return drafts;
}

function useImagePreviews(images: ProductImageDrafts) {
  const [previews, setPreviews] = useState<
    Partial<Record<ProductImageAngle, string>>
  >({});

  useEffect(() => {
    const nextPreviews: Partial<Record<ProductImageAngle, string>> = {};
    for (const angle of PRODUCT_IMAGE_ANGLES) {
      const file = images[angle].file;
      if (file) nextPreviews[angle] = URL.createObjectURL(file);
    }
    setPreviews(nextPreviews);
    return () => {
      Object.values(nextPreviews).forEach((url) => URL.revokeObjectURL(url));
    };
  }, [images]);

  return previews;
}

interface ProductFormModalProps {
  open: boolean;
  editing: boolean;
  saving: boolean;
  form: ProductFormValues;
  error: string | null;
  imageSlots: ProductImageDrafts;
  uploadProgress: number | null;
  onChange: <K extends keyof ProductFormValues>(
    field: K,
    value: ProductFormValues[K],
  ) => void;
  onImageChange: (angle: ProductImageAngle, file: File | null) => void;
  onClearImage: (angle: ProductImageAngle) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}

export function ProductFormModal({
  open,
  editing,
  saving,
  form,
  error,
  imageSlots,
  uploadProgress,
  onChange,
  onImageChange,
  onClearImage,
  onSubmit,
  onClose,
}: ProductFormModalProps) {
  const formId = "admin-product-form";
  const title = editing ? "Edit product" : "Add product";
  const imagePreviews = useImagePreviews(imageSlots);

  return (
    <AdminModal
      open={open}
      title={title}
      titleId="admin-product-modal-title"
      description={
        editing
          ? "Update product details and manage its viewing-angle images."
          : "Add a product to the Soul catalog."
      }
      isSubmitting={saving}
      onClose={onClose}
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            size="md"
            disabled={saving}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            size="md"
            loading={saving}
          >
            {editing ? "Save changes" : "Create product"}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={onSubmit} className="grid gap-5 sm:grid-cols-2">
        {error && (
          <p role="alert" className="rounded-sm border border-danger/25 bg-danger-bg px-3 py-2 text-sm text-danger sm:col-span-2">
            {error}
          </p>
        )}
        <Input
          label="Reference"
          name="reference"
          value={form.reference}
          maxLength={64}
          autoComplete="off"
          onChange={(event) => onChange("reference", event.target.value)}
          required
        />
        <Input
          label="Name"
          name="name"
          value={form.name}
          maxLength={200}
          onChange={(event) => onChange("name", event.target.value)}
          required
        />
        <Input
          label="Unit price"
          name="unit_price"
          type="number"
          step="0.01"
          min="0.01"
          value={form.unit_price}
          onChange={(event) => onChange("unit_price", event.target.value)}
          required
        />
        <Input
          label="Quantity"
          name="quantity"
          type="number"
          min="0"
          step="1"
          value={form.quantity}
          onChange={(event) => onChange("quantity", event.target.value)}
          required
        />
        <ProductOrderTypeSelect
          value={form.order_type}
          onValueChange={(value) => onChange("order_type", value)}
        />
        {form.order_type === "WAITLIST" ? (
          <label className="flex items-center gap-2 self-end pb-2 text-sm text-graphite">
            <input
              type="checkbox"
              checked={form.is_customizable}
              onChange={(event) => onChange("is_customizable", event.target.checked)}
              className="h-4 w-4 accent-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/25"
            />
            Product details and customization are open
          </label>
        ) : (
          <p className="self-end pb-2 text-xs text-muted">
            Product details and customization are always open for this order type.
          </p>
        )}
        {form.order_type === "WAITLIST" && !form.is_customizable && (
          <div className="sm:col-span-2">
            <Input
              label="Product opening date"
              name="customization_opens_at"
              type="date"
              value={form.customization_opens_at}
              onChange={(event) =>
                onChange("customization_opens_at", event.target.value)
              }
              required
            />
          </div>
        )}
        <Input
          label="Available colors"
          name="available_colors"
          hint="Separate multiple colors with commas."
          value={form.available_colors}
          onChange={(event) => onChange("available_colors", event.target.value)}
          required
        />
        <Input
          label="Available sizes"
          name="available_sizes"
          hint="Separate multiple sizes with commas."
          value={form.available_sizes}
          onChange={(event) => onChange("available_sizes", event.target.value)}
          required
        />
        <div className="sm:col-span-2">
          <Textarea
            label="Description"
            name="description"
            rows={4}
            maxLength={5000}
            value={form.description}
            onChange={(event) => onChange("description", event.target.value)}
          />
        </div>

        <section
          aria-labelledby="product-images-heading"
          className="flex flex-col gap-3 sm:col-span-2"
        >
          <div>
            <h3
              id="product-images-heading"
              className="text-xs font-medium uppercase tracking-[0.08em] text-graphite"
            >
              Product viewing images
            </h3>
            <p className="mt-1 text-xs text-muted">
              Front and Back are required. Add up to four optional views. JPEG, PNG,
              WEBP, or GIF up to 5 MB each.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {PRODUCT_IMAGE_ANGLES.map((angle) => {
              const slot = imageSlots[angle];
              const preview = imagePreviews[angle] ?? (!slot.remove ? slot.url : null);
              const inputId = `admin-product-image-${angle}`;
              const isRequired = angle === "front" || angle === "back";

              return (
                <div
                  key={angle}
                  className="flex gap-3 rounded-md border border-line bg-stone-light/40 p-3"
                >
                  <div className="relative h-28 w-24 shrink-0 overflow-hidden rounded-sm border border-line-strong bg-cloud">
                    {preview ? (
                      <Image
                        src={preview}
                        alt={`${form.name || "Product"} — ${PRODUCT_IMAGE_ANGLE_LABELS[angle]} view`}
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-muted">
                        <ImagePlus className="h-5 w-5" aria-hidden="true" />
                        <span className="text-[10px] uppercase tracking-[0.08em]">No image</span>
                      </div>
                    )}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
                    <div>
                      <label
                        htmlFor={inputId}
                        className="text-sm font-medium text-graphite"
                      >
                        {PRODUCT_IMAGE_ANGLE_LABELS[angle]}
                      </label>
                      <span
                        className={`ml-2 text-[10px] uppercase tracking-[0.08em] ${
                          isRequired ? "text-danger" : "text-muted"
                        }`}
                      >
                        {isRequired ? "Required" : "Optional"}
                      </span>
                    </div>
                    <input
                      id={inputId}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={(event: ChangeEvent<HTMLInputElement>) => {
                        onImageChange(angle, event.currentTarget.files?.[0] ?? null);
                        event.currentTarget.value = "";
                      }}
                      disabled={saving}
                      aria-label={`Upload ${PRODUCT_IMAGE_ANGLE_LABELS[angle]} image`}
                      className="block w-full text-xs text-graphite file:mr-2 file:cursor-pointer file:rounded-xs file:border file:border-navy file:bg-navy file:px-2 file:py-1.5 file:text-[10px] file:font-medium file:uppercase file:tracking-[0.06em] file:text-cloud hover:file:bg-navy-hover"
                    />
                    {slot.file && (
                      <p className="w-full truncate text-xs text-muted" title={slot.file.name}>
                        {slot.file.name}
                      </p>
                    )}
                    {slot.file || slot.url ? (
                      <button
                        type="button"
                        onClick={() => onClearImage(angle)}
                        disabled={saving}
                        className="inline-flex items-center gap-1 rounded-sm py-1 text-xs text-danger hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/25"
                      >
                        {slot.file ? (
                          <>
                            <X className="h-3 w-3" aria-hidden="true" />
                            Clear selection
                          </>
                        ) : slot.remove ? (
                          "Undo removal"
                        ) : (
                          <>
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                            Remove image
                          </>
                        )}
                      </button>
                    ) : null}
                    {slot.remove && !slot.file && (
                      <span className="text-xs text-muted">Will be removed on save.</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          {saving && uploadProgress !== null && (
            <div className="flex items-center gap-3" aria-live="polite">
              <div
                role="progressbar"
                aria-label="Product image upload progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={uploadProgress}
                className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-light"
              >
                <div
                  className="h-full bg-navy transition-[width]"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
              <span className="text-xs tabular-nums text-muted">{uploadProgress}%</span>
            </div>
          )}
        </section>

        <label className="flex items-center gap-2 text-sm text-graphite sm:col-span-2">
          <input
            type="checkbox"
            checked={form.is_active}
            onChange={(event) => onChange("is_active", event.target.checked)}
            className="h-4 w-4 accent-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/25"
          />
          Active (visible in public catalog)
        </label>
      </form>
    </AdminModal>
  );
}
