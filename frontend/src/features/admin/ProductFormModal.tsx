"use client";

import type { ChangeEvent, FormEvent, RefObject } from "react";
import Image from "next/image";
import { ImagePlus, Trash2, X } from "lucide-react";
import { AdminModal } from "@/features/admin/AdminModal";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Field";
import type { ProductOrderType } from "@/types/api";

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

interface ProductFormModalProps {
  open: boolean;
  editing: boolean;
  saving: boolean;
  form: ProductFormValues;
  error: string | null;
  existingPictureUrl: string | null;
  selectedPictureFile: File | null;
  picturePreviewUrl: string | null;
  removeExistingPicture: boolean;
  pictureInputRef: RefObject<HTMLInputElement | null>;
  onChange: <K extends keyof ProductFormValues>(
    field: K,
    value: ProductFormValues[K],
  ) => void;
  onPictureChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onClearPicture: () => void;
  onKeepPicture: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
}

export function ProductFormModal({
  open,
  editing,
  saving,
  form,
  error,
  existingPictureUrl,
  selectedPictureFile,
  picturePreviewUrl,
  removeExistingPicture,
  pictureInputRef,
  onChange,
  onPictureChange,
  onClearPicture,
  onKeepPicture,
  onSubmit,
  onClose,
}: ProductFormModalProps) {
  const formId = "admin-product-form";
  const title = editing ? "Edit product" : "Add product";

  return (
    <AdminModal
      open={open}
      title={title}
      titleId="admin-product-modal-title"
      description={
        editing
          ? "Update the product details and catalog image."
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
        <Select
          label="Order type"
          name="order_type"
          value={form.order_type}
          onChange={(event) =>
            onChange("order_type", event.target.value as ProductOrderType)
          }
          options={[
            { value: "PRE_ORDER", label: "Pre-Order" },
            { value: "WAITLIST", label: "Waitlist" },
            { value: "ORDER", label: "Order" },
          ]}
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

        <div className="flex flex-col gap-2 sm:col-span-2">
          <label
            htmlFor="admin-product-picture"
            className="text-xs font-medium uppercase tracking-[0.08em] text-graphite"
          >
            Product picture
          </label>
          <div className="flex flex-col gap-4 rounded-md border border-line bg-stone-light/40 p-4 sm:flex-row sm:items-center">
            <div className="relative h-32 w-28 shrink-0 overflow-hidden rounded-sm border border-line-strong bg-cloud">
              {picturePreviewUrl ? (
                <Image
                  src={picturePreviewUrl}
                  alt="Selected product picture preview"
                  fill
                  unoptimized
                  className="object-cover"
                />
              ) : existingPictureUrl && !removeExistingPicture ? (
                <Image
                  src={existingPictureUrl}
                  alt={form.name || "Current product picture"}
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

            <div className="flex flex-1 flex-col gap-2">
              <input
                ref={pictureInputRef}
                id="admin-product-picture"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={onPictureChange}
                disabled={saving}
                className="block w-full text-xs text-graphite file:mr-3 file:cursor-pointer file:rounded-xs file:border file:border-navy file:bg-navy file:px-3 file:py-2 file:text-xs file:font-medium file:uppercase file:tracking-[0.08em] file:text-cloud hover:file:bg-navy-hover"
              />
              <p className="text-xs leading-relaxed text-muted">
                JPEG, PNG, WEBP, or GIF up to 5 MB.
              </p>
              {selectedPictureFile && (
                <div className="flex items-center gap-3 text-xs text-graphite">
                  <span className="truncate font-medium">{selectedPictureFile.name}</span>
                  <button
                    type="button"
                    onClick={onClearPicture}
                    className="inline-flex shrink-0 items-center gap-1 rounded-sm px-1 py-1 text-graphite hover:bg-stone-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/25"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                    Clear
                  </button>
                </div>
              )}
              {!selectedPictureFile && existingPictureUrl && !removeExistingPicture && (
                <button
                  type="button"
                  onClick={onClearPicture}
                  className="inline-flex items-center gap-1 self-start rounded-sm py-1 text-xs text-danger hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/25"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                  Remove current picture
                </button>
              )}
              {!selectedPictureFile && existingPictureUrl && removeExistingPicture && (
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <span className="text-muted">Picture will be removed on save.</span>
                  <button
                    type="button"
                    onClick={onKeepPicture}
                    className="rounded-sm py-1 font-medium text-graphite underline underline-offset-2"
                  >
                    Keep picture
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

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
