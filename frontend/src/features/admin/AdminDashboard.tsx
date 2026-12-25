"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ImagePlus, Pencil, Plus, Star, Trash2, X } from "lucide-react";
import { getProductImage } from "@/config/media";
import {
  feedbacksApi,
  ordersApi,
  productsApi,
  usersApi,
} from "@/lib/api/client";
import { formatApiErrorMessage } from "@/lib/api/errors";
import { productFormSchema, registerSchema } from "@/lib/validation/schemas";
import { cn, formatDate } from "@/lib/utils/format";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Field";
import { PriceDisplay } from "@/components/ui/PriceDisplay";
import {
  EmptyState,
  InlineAlert,
  LoadingState,
  OrderStatusBadge,
} from "@/components/ui/States";
import type {
  FeedbackResponse,
  OrderResponse,
  OrderStatus,
  ProductResponse,
  UserResponse,
  UserRole,
} from "@/types/api";

type AdminTab = "products" | "orders" | "users" | "feedbacks";

const ORDER_STATUS_NEXT: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED"],
  CONFIRMED: ["CONFIRMED", "COMPLETED", "CANCELLED"],
  COMPLETED: ["COMPLETED"],
  CANCELLED: ["CANCELLED"],
};

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

export function AdminDashboard() {
  const [tab, setTab] = useState<AdminTab>("products");
  const [feedbackBanner, setFeedbackBanner] = useState<{
    tone: "error" | "success";
    message: string;
  } | null>(null);

  // Collections
  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [users, setUsers] = useState<UserResponse[]>([]);
  const [feedbacks, setFeedbacks] = useState<FeedbackResponse[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [orderStatusFilter, setOrderStatusFilter] = useState("");
  const [fbUserIdFilter, setFbUserIdFilter] = useState("");

  // Product form
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [productForm, setProductForm] = useState({
    reference: "",
    name: "",
    unit_price: "",
    quantity: "0",
    available_colors: "Black, Stone",
    available_sizes: "S, M, L, XL",
    description: "",
    is_active: true,
  });
  const [existingPictureUrl, setExistingPictureUrl] = useState<string | null>(null);
  const [selectedPictureFile, setSelectedPictureFile] = useState<File | null>(null);
  const [picturePreviewUrl, setPicturePreviewUrl] = useState<string | null>(null);
  const [removeExistingPicture, setRemoveExistingPicture] = useState(false);
  const pictureInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!selectedPictureFile) {
      setPicturePreviewUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(selectedPictureFile);
    setPicturePreviewUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [selectedPictureFile]);

  // User create form
  const [showUserForm, setShowUserForm] = useState(false);
  const [userForm, setUserForm] = useState({
    first_name: "",
    last_name: "",
    age: "25",
    phone: "",
    home_address: "",
    password: "",
    role: "USER" as UserRole,
  });

  const notify = (tone: "error" | "success", message: string) => {
    setFeedbackBanner({ tone, message });
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, ordRes, usrRes, fbRes] = await Promise.all([
        productsApi.list({ include_inactive: true, page: 1, page_size: 100 }),
        ordersApi.list({
          status: (orderStatusFilter as OrderStatus) || undefined,
          page: 1,
          page_size: 100,
        }),
        usersApi.list({ page: 1, page_size: 100 }),
        feedbacksApi.list({
          user_id: fbUserIdFilter.trim() || undefined,
          page: 1,
          page_size: 100,
        }),
      ]);
      setProducts(prodRes.items);
      setOrders(ordRes.items);
      setUsers(usrRes.items);
      setFeedbacks(fbRes.items);
    } catch (err) {
      notify("error", formatApiErrorMessage(err, "Unable to load admin data."));
    } finally {
      setLoading(false);
    }
  }, [orderStatusFilter, fbUserIdFilter]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  /* ---------------- Product Handlers ---------------- */
  const resetPictureState = (imageUrl: string | null = null) => {
    setExistingPictureUrl(imageUrl);
    setSelectedPictureFile(null);
    setRemoveExistingPicture(false);
    if (pictureInputRef.current) {
      pictureInputRef.current.value = "";
    }
  };

  const openCreateProduct = () => {
    setEditingProductId(null);
    setProductForm({
      reference: "",
      name: "",
      unit_price: "",
      quantity: "10",
      available_colors: "Black, Sand",
      available_sizes: "S, M, L, XL",
      description: "",
      is_active: true,
    });
    resetPictureState(null);
    setShowProductForm(true);
  };

  const openEditProduct = (product: ProductResponse) => {
    setEditingProductId(product.id);
    setProductForm({
      reference: product.reference,
      name: product.name,
      unit_price: product.unit_price,
      quantity: String(product.quantity),
      available_colors: product.available_colors.join(", "),
      available_sizes: product.available_sizes.join(", "),
      description: product.description ?? "",
      is_active: product.is_active,
    });
    resetPictureState(product.image_url);
    setShowProductForm(true);
  };

  const handlePictureChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setSelectedPictureFile(null);
      return;
    }
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      notify("error", "Unsupported image type. Choose a JPEG, PNG, WEBP, or GIF file.");
      if (pictureInputRef.current) {
        pictureInputRef.current.value = "";
      }
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      notify("error", "Image file is too large. Maximum allowed size is 5 MB.");
      if (pictureInputRef.current) {
        pictureInputRef.current.value = "";
      }
      return;
    }
    setSelectedPictureFile(file);
    setRemoveExistingPicture(false);
    setFeedbackBanner(null);
  };

  const handleClearPicture = () => {
    if (selectedPictureFile) {
      setSelectedPictureFile(null);
      if (pictureInputRef.current) {
        pictureInputRef.current.value = "";
      }
      return;
    }
    if (existingPictureUrl) {
      setRemoveExistingPicture(true);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingProduct) return;
    setFeedbackBanner(null);

    const parsed = productFormSchema.safeParse(productForm);
    if (!parsed.success) {
      notify("error", parsed.error.issues[0]?.message ?? "Check product fields.");
      return;
    }

    const payload = {
      reference: parsed.data.reference,
      name: parsed.data.name,
      unit_price: parsed.data.unit_price,
      quantity: parsed.data.quantity,
      available_colors: parsed.data.available_colors
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean),
      available_sizes: parsed.data.available_sizes
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      description: parsed.data.description?.trim() || null,
      is_active: parsed.data.is_active,
    };

    setSavingProduct(true);
    let savedProductId = editingProductId;
    const isCreating = !editingProductId;

    try {
      if (editingProductId) {
        await productsApi.update(editingProductId, payload);
      } else {
        const created = await productsApi.create(payload);
        savedProductId = created.id;
      }

      if (savedProductId) {
        try {
          if (selectedPictureFile) {
            await productsApi.uploadPicture(savedProductId, selectedPictureFile);
          } else if (!isCreating && removeExistingPicture && existingPictureUrl) {
            await productsApi.deletePicture(savedProductId);
          }
        } catch (picErr) {
          setEditingProductId(savedProductId);
          await loadAll();
          notify(
            "error",
            `Product ${payload.reference} was saved, but updating the picture failed: ${formatApiErrorMessage(picErr, "Unable to upload picture.")}`,
          );
          return;
        }
      }

      notify(
        "success",
        isCreating
          ? `Created product ${payload.reference}.`
          : `Updated product ${payload.reference}.`,
      );
      setShowProductForm(false);
      setEditingProductId(null);
      resetPictureState(null);
      await loadAll();
    } catch (err) {
      notify("error", formatApiErrorMessage(err, "Unable to save product."));
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (product: ProductResponse) => {
    setFeedbackBanner(null);
    try {
      await productsApi.remove(product.id);
      notify("success", `Deleted product ${product.reference}.`);
      await loadAll();
    } catch (err) {
      notify("error", formatApiErrorMessage(err, "Unable to delete product."));
    }
  };

  /* ---------------- Order Handlers ---------------- */
  const handleOrderStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setFeedbackBanner(null);
    try {
      await ordersApi.update(orderId, { status: nextStatus });
      notify("success", `Order status updated to ${nextStatus}.`);
      await loadAll();
    } catch (err) {
      notify("error", formatApiErrorMessage(err, "Unable to update order status."));
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    setFeedbackBanner(null);
    try {
      await ordersApi.remove(orderId);
      notify("success", "Order deleted.");
      await loadAll();
    } catch (err) {
      notify("error", formatApiErrorMessage(err, "Unable to delete order."));
    }
  };

  /* ---------------- User Handlers ---------------- */
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackBanner(null);

    const parsed = registerSchema.safeParse({
      first_name: userForm.first_name,
      last_name: userForm.last_name,
      age: userForm.age,
      phone: userForm.phone,
      home_address: userForm.home_address,
      password: userForm.password,
    });
    if (!parsed.success) {
      notify("error", parsed.error.issues[0]?.message ?? "Check user fields.");
      return;
    }

    try {
      await usersApi.create({ ...parsed.data, role: userForm.role, is_active: true });
      notify("success", `Created ${userForm.role} user ${parsed.data.phone}.`);
      setShowUserForm(false);
      setUserForm({
        first_name: "",
        last_name: "",
        age: "25",
        phone: "",
        home_address: "",
        password: "",
        role: "USER",
      });
      await loadAll();
    } catch (err) {
      notify("error", formatApiErrorMessage(err, "Unable to create user."));
    }
  };

  const handleToggleUserRole = async (usr: UserResponse) => {
    const nextRole: UserRole = usr.role === "ADMIN" ? "USER" : "ADMIN";
    setFeedbackBanner(null);
    try {
      await usersApi.update(usr.id, { role: nextRole });
      notify("success", `Updated ${usr.phone} role to ${nextRole}.`);
      await loadAll();
    } catch (err) {
      notify("error", formatApiErrorMessage(err, "Unable to update role."));
    }
  };

  const handleToggleUserActive = async (usr: UserResponse) => {
    setFeedbackBanner(null);
    try {
      await usersApi.update(usr.id, { is_active: !usr.is_active });
      notify("success", `${usr.phone} is now ${!usr.is_active ? "active" : "deactivated"}.`);
      await loadAll();
    } catch (err) {
      notify("error", formatApiErrorMessage(err, "Unable to update account status."));
    }
  };

  const handleDeleteUser = async (usr: UserResponse) => {
    setFeedbackBanner(null);
    try {
      await usersApi.remove(usr.id);
      notify("success", `Deleted user ${usr.phone}. Historical orders preserved.`);
      await loadAll();
    } catch (err) {
      notify("error", formatApiErrorMessage(err, "Unable to delete user."));
    }
  };

  /* ---------------- Feedback Handlers ---------------- */
  const handleDeleteFeedback = async (id: string) => {
    setFeedbackBanner(null);
    try {
      await feedbacksApi.remove(id);
      notify("success", "Feedback entry removed.");
      await loadAll();
    } catch (err) {
      notify("error", formatApiErrorMessage(err, "Unable to delete feedback."));
    }
  };

  const tabs: Array<{ id: AdminTab; label: string }> = [
    { id: "products", label: `Products (${products.length})` },
    { id: "orders", label: `Orders (${orders.length})` },
    { id: "users", label: `Users (${users.length})` },
    { id: "feedbacks", label: `Feedback (${feedbacks.length})` },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="border border-line bg-cloud p-4">
          <p className="text-[11px] uppercase tracking-[0.12em] text-mushroom">Products</p>
          <p className="mt-1 font-heading text-2xl font-medium tabular-nums text-navy">
            {products.length}
          </p>
        </div>
        <div className="border border-line bg-cloud p-4">
          <p className="text-[11px] uppercase tracking-[0.12em] text-mushroom">Orders</p>
          <p className="mt-1 font-heading text-2xl font-medium tabular-nums text-navy">
            {orders.length}
          </p>
        </div>
        <div className="border border-line bg-cloud p-4">
          <p className="text-[11px] uppercase tracking-[0.12em] text-mushroom">Users</p>
          <p className="mt-1 font-heading text-2xl font-medium tabular-nums text-navy">
            {users.length}
          </p>
        </div>
        <div className="border border-line bg-cloud p-4">
          <p className="text-[11px] uppercase tracking-[0.12em] text-mushroom">Feedback</p>
          <p className="mt-1 font-heading text-2xl font-medium tabular-nums text-navy">
            {feedbacks.length}
          </p>
        </div>
      </div>

      {feedbackBanner && (
        <InlineAlert tone={feedbackBanner.tone}>{feedbackBanner.message}</InlineAlert>
      )}

      <div className="flex flex-wrap gap-2 border-b border-line" role="tablist">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={cn(
              "-mb-px border-b-2 px-4 py-3 text-xs font-medium uppercase tracking-[0.12em] transition-colors cursor-pointer",
              tab === item.id
                ? "border-navy text-navy"
                : "border-transparent text-muted hover:text-graphite",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState label="Loading management data..." />
      ) : (
        <>
          {/* PRODUCTS TAB */}
          {tab === "products" && (
            <div className="flex flex-col gap-5">
              <div className="flex justify-end">
                <Button size="sm" onClick={openCreateProduct}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  New product
                </Button>
              </div>

              {showProductForm && (
                <form
                  onSubmit={handleSaveProduct}
                  className="grid gap-4 border border-line bg-cloud p-6 sm:grid-cols-2"
                >
                  <h2 className="font-heading text-lg font-medium text-navy sm:col-span-2">
                    {editingProductId ? "Edit product" : "Create product"}
                  </h2>
                  <Input
                    label="Reference"
                    value={productForm.reference}
                    onChange={(e) =>
                      setProductForm((f) => ({ ...f, reference: e.target.value }))
                    }
                    required
                  />
                  <Input
                    label="Name"
                    value={productForm.name}
                    onChange={(e) => setProductForm((f) => ({ ...f, name: e.target.value }))}
                    required
                  />
                  <Input
                    label="Unit price"
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={productForm.unit_price}
                    onChange={(e) =>
                      setProductForm((f) => ({ ...f, unit_price: e.target.value }))
                    }
                    required
                  />
                  <Input
                    label="Quantity"
                    type="number"
                    min="0"
                    value={productForm.quantity}
                    onChange={(e) =>
                      setProductForm((f) => ({ ...f, quantity: e.target.value }))
                    }
                    required
                  />
                  <Input
                    label="Colors (comma-separated)"
                    value={productForm.available_colors}
                    onChange={(e) =>
                      setProductForm((f) => ({ ...f, available_colors: e.target.value }))
                    }
                    required
                  />
                  <Input
                    label="Sizes (comma-separated)"
                    value={productForm.available_sizes}
                    onChange={(e) =>
                      setProductForm((f) => ({ ...f, available_sizes: e.target.value }))
                    }
                    required
                  />
                  <div className="sm:col-span-2">
                    <Textarea
                      label="Description"
                      rows={3}
                      value={productForm.description}
                      onChange={(e) =>
                        setProductForm((f) => ({ ...f, description: e.target.value }))
                      }
                    />
                  </div>
                  <div className="flex flex-col gap-2 sm:col-span-2">
                    <label
                      htmlFor="product-picture"
                      className="text-xs font-medium uppercase tracking-[0.08em] text-graphite"
                    >
                      Product picture
                    </label>
                    <div className="flex flex-col gap-4 border border-line bg-stone-light/40 p-4 sm:flex-row sm:items-center">
                      <div className="relative h-28 w-24 shrink-0 overflow-hidden border border-line-strong bg-cloud">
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
                            alt={productForm.name || "Current product picture"}
                            fill
                            unoptimized
                            className="object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-mushroom">
                            <ImagePlus className="h-5 w-5" aria-hidden="true" />
                            <span className="text-[10px] uppercase tracking-[0.08em]">
                              No image
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-1 flex-col gap-2">
                        <input
                          ref={pictureInputRef}
                          id="product-picture"
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          onChange={handlePictureChange}
                          className="block w-full text-xs text-graphite file:mr-3 file:cursor-pointer file:border file:border-navy file:bg-navy file:px-3 file:py-1.5 file:text-xs file:font-medium file:uppercase file:tracking-[0.08em] file:text-cloud hover:file:bg-navy-hover"
                        />
                        <p className="text-xs text-muted">
                          JPEG, PNG, WEBP, or GIF up to 5 MB. Stored on the backend in{" "}
                          <code className="font-mono text-[11px]">pcitures/</code>.
                        </p>
                        {selectedPictureFile && (
                          <div className="flex items-center gap-3 text-xs text-graphite">
                            <span className="truncate font-medium">
                              {selectedPictureFile.name}
                            </span>
                            <button
                              type="button"
                              onClick={handleClearPicture}
                              className="inline-flex shrink-0 items-center gap-1 uppercase tracking-[0.08em] text-danger hover:underline cursor-pointer"
                            >
                              <X className="h-3 w-3" aria-hidden="true" />
                              Clear
                            </button>
                          </div>
                        )}
                        {!selectedPictureFile && existingPictureUrl && !removeExistingPicture && (
                          <div>
                            <button
                              type="button"
                              onClick={handleClearPicture}
                              className="inline-flex items-center gap-1 text-xs uppercase tracking-[0.08em] text-danger hover:underline cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                              Remove current picture
                            </button>
                          </div>
                        )}
                        {!selectedPictureFile && existingPictureUrl && removeExistingPicture && (
                          <div className="flex items-center gap-3 text-xs">
                            <span className="text-muted">
                              Picture will be removed on save.
                            </span>
                            <button
                              type="button"
                              onClick={() => setRemoveExistingPicture(false)}
                              className="uppercase tracking-[0.08em] text-navy hover:underline cursor-pointer"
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
                      checked={productForm.is_active}
                      onChange={(e) =>
                        setProductForm((f) => ({ ...f, is_active: e.target.checked }))
                      }
                    />
                    Active (visible in public catalog)
                  </label>
                  <div className="flex gap-2 sm:col-span-2">
                    <Button type="submit" size="sm" loading={savingProduct}>
                      Save product
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={savingProduct}
                      onClick={() => {
                        setShowProductForm(false);
                        setEditingProductId(null);
                        resetPictureState(null);
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              )}

              {products.length === 0 ? (
                <EmptyState title="No products yet" description="Create your first catalog piece above." />
              ) : (
                <div className="overflow-x-auto border border-line bg-cloud">
                  <table className="w-full min-w-[700px] border-collapse text-left text-sm">
                    <thead className="border-b border-line bg-stone-light text-[11px] uppercase tracking-[0.1em] text-muted">
                      <tr>
                        <th className="px-4 py-3 font-medium">Picture</th>
                        <th className="px-4 py-3 font-medium">Reference</th>
                        <th className="px-4 py-3 font-medium">Name</th>
                        <th className="px-4 py-3 font-medium">Price</th>
                        <th className="px-4 py-3 font-medium">Qty</th>
                        <th className="px-4 py-3 font-medium">Status</th>
                        <th className="px-4 py-3 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {products.map((product) => {
                        const thumb = getProductImage(product);
                        return (
                        <tr key={product.id}>
                          <td className="px-4 py-3">
                            <div className="relative h-12 w-10 overflow-hidden border border-line bg-stone-light">
                              <Image
                                src={thumb.src}
                                alt={thumb.alt}
                                fill
                                unoptimized
                                sizes="40px"
                                className="object-cover"
                              />
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-mushroom">
                            {product.reference}
                          </td>
                          <td className="px-4 py-3 font-medium text-graphite">
                            {product.name}
                          </td>
                          <td className="px-4 py-3">
                            <PriceDisplay amount={product.unit_price} className="text-sm" />
                          </td>
                          <td className="px-4 py-3 tabular-nums text-graphite">
                            {product.quantity}
                          </td>
                          <td className="px-4 py-3 text-xs uppercase tracking-[0.08em]">
                            {product.is_active ? (
                              <span className="text-success">Active</span>
                            ) : (
                              <span className="text-muted">Inactive</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex justify-end gap-3">
                              <button
                                type="button"
                                onClick={() => openEditProduct(product)}
                                className="inline-flex items-center gap-1 text-xs uppercase tracking-[0.08em] text-navy hover:underline cursor-pointer"
                              >
                                <Pencil className="h-3 w-3" /> Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteProduct(product)}
                                className="inline-flex items-center gap-1 text-xs uppercase tracking-[0.08em] text-danger hover:underline cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" /> Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ORDERS TAB */}
          {tab === "orders" && (
            <div className="flex flex-col gap-5">
              <div className="w-full sm:w-56">
                <Select
                  label="Filter by status"
                  value={orderStatusFilter}
                  onChange={(e) => setOrderStatusFilter(e.target.value)}
                  options={[
                    { value: "", label: "All statuses" },
                    { value: "PENDING", label: "PENDING" },
                    { value: "CONFIRMED", label: "CONFIRMED" },
                    { value: "COMPLETED", label: "COMPLETED" },
                    { value: "CANCELLED", label: "CANCELLED" },
                  ]}
                />
              </div>

              {orders.length === 0 ? (
                <EmptyState title="No orders found" />
              ) : (
                <div className="overflow-x-auto border border-line bg-cloud">
                  <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                    <thead className="border-b border-line bg-stone-light text-[11px] uppercase tracking-[0.1em] text-muted">
                      <tr>
                        <th className="px-4 py-3 font-medium">Customer</th>
                        <th className="px-4 py-3 font-medium">Item / Qty</th>
                        <th className="px-4 py-3 font-medium">Total</th>
                        <th className="px-4 py-3 font-medium">Type</th>
                        <th className="px-4 py-3 font-medium">Status</th>
                        <th className="px-4 py-3 font-medium">Date</th>
                        <th className="px-4 py-3 font-medium text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {orders.map((order) => (
                        <tr key={order.id}>
                          <td className="px-4 py-3">
                            <p className="font-medium text-graphite">
                              {order.customer_first_name} {order.customer_last_name}
                            </p>
                            <p className="text-xs text-muted">{order.customer_phone}</p>
                            <p className="text-xs text-muted">{order.delivery_address}</p>
                          </td>
                          <td className="px-4 py-3 text-xs text-graphite">
                            <p>Qty {order.quantity}</p>
                            <p className="text-muted">
                              {[order.selected_color, order.selected_size]
                                .filter(Boolean)
                                .join(" · ") || "Standard"}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <PriceDisplay amount={order.total_price} className="text-sm" />
                          </td>
                          <td className="px-4 py-3 text-xs uppercase tracking-[0.08em] text-muted">
                            {order.user_id ? "Account" : "Guest"}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-col gap-1.5">
                              <OrderStatusBadge status={order.status} />
                              {ORDER_STATUS_NEXT[order.status].length > 1 && (
                                <select
                                  aria-label={`Change status for order ${order.id}`}
                                  value={order.status}
                                  onChange={(e) =>
                                    void handleOrderStatusChange(
                                      order.id,
                                      e.target.value as OrderStatus,
                                    )
                                  }
                                  className="border border-line-strong bg-cloud px-2 py-1 text-xs"
                                >
                                  {ORDER_STATUS_NEXT[order.status].map((s) => (
                                    <option key={s} value={s}>
                                      {s}
                                    </option>
                                  ))}
                                </select>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs text-muted">
                            {formatDate(order.created_at)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => void handleDeleteOrder(order.id)}
                              className="inline-flex items-center gap-1 text-xs uppercase tracking-[0.08em] text-danger hover:underline cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" /> Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* USERS TAB */}
          {tab === "users" && (
            <div className="flex flex-col gap-5">
              <div className="flex justify-end">
                <Button size="sm" onClick={() => setShowUserForm((v) => !v)}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  New user
                </Button>
              </div>

              {showUserForm && (
                <form
                  onSubmit={handleCreateUser}
                  className="grid gap-4 border border-line bg-cloud p-6 sm:grid-cols-2"
                >
                  <Input
                    label="First name"
                    value={userForm.first_name}
                    onChange={(e) =>
                      setUserForm((f) => ({ ...f, first_name: e.target.value }))
                    }
                    required
                  />
                  <Input
                    label="Last name"
                    value={userForm.last_name}
                    onChange={(e) =>
                      setUserForm((f) => ({ ...f, last_name: e.target.value }))
                    }
                    required
                  />
                  <Input
                    label="Age"
                    type="number"
                    min={13}
                    max={120}
                    value={userForm.age}
                    onChange={(e) => setUserForm((f) => ({ ...f, age: e.target.value }))}
                    required
                  />
                  <Input
                    label="Phone"
                    value={userForm.phone}
                    onChange={(e) => setUserForm((f) => ({ ...f, phone: e.target.value }))}
                    required
                  />
                  <Input
                    label="Home address"
                    value={userForm.home_address}
                    onChange={(e) =>
                      setUserForm((f) => ({ ...f, home_address: e.target.value }))
                    }
                    required
                  />
                  <Input
                    label="Password"
                    type="password"
                    value={userForm.password}
                    onChange={(e) =>
                      setUserForm((f) => ({ ...f, password: e.target.value }))
                    }
                    required
                  />
                  <Select
                    label="Role"
                    value={userForm.role}
                    onChange={(e) =>
                      setUserForm((f) => ({ ...f, role: e.target.value as UserRole }))
                    }
                    options={[
                      { value: "USER", label: "USER" },
                      { value: "ADMIN", label: "ADMIN" },
                    ]}
                  />
                  <div className="flex items-end gap-2">
                    <Button type="submit" size="sm">
                      Create user
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => setShowUserForm(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              )}

              <div className="overflow-x-auto border border-line bg-cloud">
                <table className="w-full min-w-[740px] border-collapse text-left text-sm">
                  <thead className="border-b border-line bg-stone-light text-[11px] uppercase tracking-[0.1em] text-muted">
                    <tr>
                      <th className="px-4 py-3 font-medium">Name</th>
                      <th className="px-4 py-3 font-medium">Phone</th>
                      <th className="px-4 py-3 font-medium">Role</th>
                      <th className="px-4 py-3 font-medium">Status</th>
                      <th className="px-4 py-3 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {users.map((usr) => (
                      <tr key={usr.id}>
                        <td className="px-4 py-3">
                          <p className="font-medium text-graphite">
                            {usr.first_name} {usr.last_name}
                          </p>
                          <p className="font-mono text-[10px] text-mushroom">{usr.id}</p>
                        </td>
                        <td className="px-4 py-3 text-graphite">{usr.phone}</td>
                        <td className="px-4 py-3 text-xs font-medium uppercase tracking-[0.08em] text-navy">
                          {usr.role}
                        </td>
                        <td className="px-4 py-3 text-xs uppercase tracking-[0.08em]">
                          {usr.is_active ? (
                            <span className="text-success">Active</span>
                          ) : (
                            <span className="text-danger">Inactive</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-3 text-xs uppercase tracking-[0.08em]">
                            <button
                              type="button"
                              onClick={() => void handleToggleUserRole(usr)}
                              className="text-navy hover:underline cursor-pointer"
                            >
                              {usr.role === "ADMIN" ? "Set USER" : "Promote ADMIN"}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleToggleUserActive(usr)}
                              className="text-muted hover:text-navy hover:underline cursor-pointer"
                            >
                              {usr.is_active ? "Deactivate" : "Activate"}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteUser(usr)}
                              className="text-danger hover:underline cursor-pointer"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* FEEDBACKS TAB */}
          {tab === "feedbacks" && (
            <div className="flex flex-col gap-5">
              <div className="flex max-w-sm items-end gap-2">
                <div className="flex-1">
                  <Input
                    label="Filter by User UUID (Admin)"
                    placeholder="Optional user UUID"
                    value={fbUserIdFilter}
                    onChange={(e) => setFbUserIdFilter(e.target.value)}
                  />
                </div>
                <Button size="sm" variant="secondary" onClick={() => void loadAll()}>
                  Filter
                </Button>
              </div>

              {feedbacks.length === 0 ? (
                <EmptyState title="No feedback entries found" />
              ) : (
                <div className="flex flex-col divide-y divide-line border border-line bg-cloud">
                  {feedbacks.map((fb) => (
                    <div
                      key={fb.id}
                      className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-start"
                    >
                      <div className="flex flex-col gap-1.5">
                        <div className="flex flex-wrap items-center gap-3 text-xs">
                          <span className="uppercase tracking-[0.1em] text-mushroom">
                            {fb.is_anonymous ? "Anonymous" : `User ${fb.user_id}`}
                          </span>
                          {fb.rating !== null && (
                            <span className="inline-flex items-center gap-1 font-medium text-navy">
                              <Star className="h-3 w-3 fill-navy text-navy" />
                              {fb.rating}/5
                            </span>
                          )}
                          <span className="text-muted">{formatDate(fb.created_at)}</span>
                        </div>
                        <p className="text-sm leading-relaxed text-graphite">{fb.content}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleDeleteFeedback(fb.id)}
                        className="inline-flex shrink-0 items-center gap-1 text-xs uppercase tracking-[0.08em] text-danger hover:underline cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
