"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Pencil, Plus, Star, Trash2 } from "lucide-react";
import { getProductImage } from "@/config/media";
import {
  feedbacksApi,
  ordersApi,
  productsApi,
  usersApi,
} from "@/lib/api/client";
import { formatApiErrorMessage } from "@/lib/api/errors";
import {
  productFormSchema,
  profileUpdateSchema,
  registerSchema,
} from "@/lib/validation/schemas";
import { cn, formatDate } from "@/lib/utils/format";
import { Button } from "@/components/ui/Button";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { Input } from "@/components/ui/Field";
import { PriceDisplay } from "@/components/ui/PriceDisplay";
import {
  EmptyState,
  InlineAlert,
  LoadingState,
  OrderStatusBadge,
} from "@/components/ui/States";
import { useAuth } from "@/features/auth/AuthContext";
import { ProductFormModal, type ProductFormValues } from "@/features/admin/ProductFormModal";
import { UserFormModal, type UserFormValues } from "@/features/admin/UserFormModal";
import type {
  FeedbackResponse,
  OrderResponse,
  OrderStatus,
  ProductResponse,
  UserResponse,
  UserRole,
  UserUpdateRequest,
} from "@/types/api";

type AdminTab = "products" | "orders" | "users" | "feedbacks";

const ORDER_STATUS_NEXT: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED"],
  CONFIRMED: ["CONFIRMED", "COMPLETED", "CANCELLED"],
  COMPLETED: ["COMPLETED"],
  CANCELLED: ["CANCELLED"],
};

function isAllowedOrderStatus(current: OrderStatus, next: string): next is OrderStatus {
  return ORDER_STATUS_NEXT[current].some((status) => status === next);
}

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

const createEmptyUserForm = (): UserFormValues => ({
  first_name: "",
  last_name: "",
  age: "25",
  phone: "",
  home_address: "",
  password: "",
  role: "USER",
});

export function AdminDashboard() {
  const { user: currentUser } = useAuth();
  const canManageRoles = currentUser?.role === "ADMIN";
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
  const [updatingOrderStatusIds, setUpdatingOrderStatusIds] = useState<Set<string>>(
    new Set(),
  );

  // Product form
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [productFormError, setProductFormError] = useState<string | null>(null);
  const [productForm, setProductForm] = useState<ProductFormValues>({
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

  // User create/edit form
  const [showUserForm, setShowUserForm] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [savingUser, setSavingUser] = useState(false);
  const [userFormError, setUserFormError] = useState<string | null>(null);
  const [userForm, setUserForm] = useState<UserFormValues>({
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

  const loadAll = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);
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
      if (showLoader) setLoading(false);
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
    setProductFormError(null);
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
    setProductFormError(null);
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

  const closeProductForm = () => {
    if (savingProduct) return;
    setShowProductForm(false);
    setEditingProductId(null);
    setProductFormError(null);
    resetPictureState(null);
  };

  const updateProductForm = <K extends keyof ProductFormValues>(
    field: K,
    value: ProductFormValues[K],
  ) => {
    setProductForm((current) => ({ ...current, [field]: value }));
    setProductFormError(null);
  };

  const handlePictureChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setSelectedPictureFile(null);
      return;
    }
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setProductFormError("Unsupported image type. Choose a JPEG, PNG, WEBP, or GIF file.");
      if (pictureInputRef.current) {
        pictureInputRef.current.value = "";
      }
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setProductFormError("Image file is too large. Maximum allowed size is 5 MB.");
      if (pictureInputRef.current) {
        pictureInputRef.current.value = "";
      }
      return;
    }
    setSelectedPictureFile(file);
    setRemoveExistingPicture(false);
    setProductFormError(null);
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
      setProductFormError(parsed.error.issues[0]?.message ?? "Check product fields.");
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
    setProductFormError(null);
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
          await loadAll(false);
          const message = `Product ${payload.reference} was saved, but updating the picture failed: ${formatApiErrorMessage(picErr, "Unable to upload picture.")}`;
          setProductFormError(message);
          notify("error", message);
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
      setProductFormError(null);
      resetPictureState(null);
      await loadAll(false);
    } catch (err) {
      const message = formatApiErrorMessage(err, "Unable to save product.");
      setProductFormError(message);
      notify("error", message);
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (product: ProductResponse) => {
    setFeedbackBanner(null);
    try {
      await productsApi.remove(product.id);
      notify("success", `Deleted product ${product.reference}.`);
      await loadAll(false);
    } catch (err) {
      notify("error", formatApiErrorMessage(err, "Unable to delete product."));
    }
  };

  /* ---------------- Order Handlers ---------------- */
  const handleOrderStatusChange = async (
    order: OrderResponse,
    nextStatusValue: string,
  ) => {
    if (!isAllowedOrderStatus(order.status, nextStatusValue)) {
      notify("error", "That order status transition is not allowed.");
      return;
    }
    if (order.status === nextStatusValue) return;

    setFeedbackBanner(null);
    setUpdatingOrderStatusIds((current) => new Set(current).add(order.id));
    try {
      const updatedOrder = await ordersApi.update(order.id, { status: nextStatusValue });
      setOrders((current) => {
        if (orderStatusFilter && updatedOrder.status !== orderStatusFilter) {
          return current.filter((item) => item.id !== order.id);
        }
        return current.map((item) =>
          item.id === order.id ? { ...item, ...updatedOrder } : item,
        );
      });
      notify("success", `Order status updated to ${updatedOrder.status}.`);
    } catch (err) {
      notify("error", formatApiErrorMessage(err, "Unable to update order status."));
    } finally {
      setUpdatingOrderStatusIds((current) => {
        const next = new Set(current);
        next.delete(order.id);
        return next;
      });
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    setFeedbackBanner(null);
    try {
      await ordersApi.remove(orderId);
      notify("success", "Order deleted.");
      await loadAll(false);
    } catch (err) {
      notify("error", formatApiErrorMessage(err, "Unable to delete order."));
    }
  };

  /* ---------------- User Handlers ---------------- */
  const updateUserForm = <K extends keyof UserFormValues>(
    field: K,
    value: UserFormValues[K],
  ) => {
    setUserForm((current) => ({ ...current, [field]: value }));
    setUserFormError(null);
  };

  const openCreateUser = () => {
    setEditingUserId(null);
    setUserForm(createEmptyUserForm());
    setUserFormError(null);
    setShowUserForm(true);
  };

  const openEditUser = (usr: UserResponse) => {
    setEditingUserId(usr.id);
    setUserForm({
      first_name: usr.first_name,
      last_name: usr.last_name,
      age: String(usr.age),
      phone: usr.phone,
      home_address: usr.home_address,
      password: "",
      role: usr.role,
    });
    setUserFormError(null);
    setShowUserForm(true);
  };

  const closeUserForm = () => {
    if (savingUser) return;
    setShowUserForm(false);
    setEditingUserId(null);
    setUserFormError(null);
  };

  const handleSaveUser = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (savingUser) return;
    setFeedbackBanner(null);
    setUserFormError(null);

    const profile = profileUpdateSchema.safeParse({
      first_name: userForm.first_name,
      last_name: userForm.last_name,
      age: userForm.age,
      phone: userForm.phone,
      home_address: userForm.home_address,
    });
    if (!profile.success) {
      const message = profile.error.issues[0]?.message ?? "Check user fields.";
      setUserFormError(message);
      return;
    }

    if (editingUserId) {
      const payload: UserUpdateRequest = { ...profile.data };
      if (userForm.password) {
        const password = registerSchema.shape.password.safeParse(userForm.password);
        if (!password.success) {
          setUserFormError(password.error.issues[0]?.message ?? "Check the new password.");
          return;
        }
        payload.password = password.data;
      }
      if (canManageRoles) payload.role = userForm.role;

      setSavingUser(true);
      try {
        const updated = await usersApi.update(editingUserId, payload);
        notify("success", `Updated user ${updated.phone}.`);
        setShowUserForm(false);
        setEditingUserId(null);
        setUserFormError(null);
        setUserForm(createEmptyUserForm());
        await loadAll();
      } catch (err) {
        const message = formatApiErrorMessage(err, "Unable to update user.");
        setUserFormError(message);
        notify("error", message);
      } finally {
        setSavingUser(false);
      }
      return;
    }

    const parsed = registerSchema.safeParse({
      ...profile.data,
      password: userForm.password,
    });
    if (!parsed.success) {
      setUserFormError(parsed.error.issues[0]?.message ?? "Check user fields.");
      return;
    }

    setSavingUser(true);
    try {
      const created = await usersApi.create({
        ...parsed.data,
        ...(canManageRoles ? { role: userForm.role } : {}),
        is_active: true,
      });
      notify("success", `Created ${created.role} user ${created.phone}.`);
      setShowUserForm(false);
      setUserFormError(null);
      setUserForm(createEmptyUserForm());
      await loadAll();
    } catch (err) {
      const message = formatApiErrorMessage(err, "Unable to create user.");
      setUserFormError(message);
      notify("error", message);
    } finally {
      setSavingUser(false);
    }
  };

  const handleToggleUserRole = async (usr: UserResponse) => {
    if (!canManageRoles) return;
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
          <p className="text-[11px] uppercase tracking-[0.12em] text-muted">Products</p>
          <p className="mt-1 font-heading text-2xl font-medium tabular-nums text-graphite">
            {products.length}
          </p>
        </div>
        <div className="border border-line bg-cloud p-4">
          <p className="text-[11px] uppercase tracking-[0.12em] text-muted">Orders</p>
          <p className="mt-1 font-heading text-2xl font-medium tabular-nums text-graphite">
            {orders.length}
          </p>
        </div>
        <div className="border border-line bg-cloud p-4">
          <p className="text-[11px] uppercase tracking-[0.12em] text-muted">Users</p>
          <p className="mt-1 font-heading text-2xl font-medium tabular-nums text-graphite">
            {users.length}
          </p>
        </div>
        <div className="border border-line bg-cloud p-4">
          <p className="text-[11px] uppercase tracking-[0.12em] text-muted">Feedback</p>
          <p className="mt-1 font-heading text-2xl font-medium tabular-nums text-graphite">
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
                ? "border-navy text-graphite"
                : "border-transparent text-muted hover:text-graphite",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState label="Loading management data..." tone="neutral" />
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

              <ProductFormModal
                open={showProductForm}
                editing={Boolean(editingProductId)}
                saving={savingProduct}
                form={productForm}
                error={productFormError}
                existingPictureUrl={existingPictureUrl}
                selectedPictureFile={selectedPictureFile}
                picturePreviewUrl={picturePreviewUrl}
                removeExistingPicture={removeExistingPicture}
                pictureInputRef={pictureInputRef}
                onChange={updateProductForm}
                onPictureChange={handlePictureChange}
                onClearPicture={handleClearPicture}
                onKeepPicture={() => setRemoveExistingPicture(false)}
                onSubmit={handleSaveProduct}
                onClose={closeProductForm}
              />

              {products.length === 0 ? (
                <EmptyState
                  title="No products yet"
                  description="Create your first catalog piece above."
                  tone="neutral"
                />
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
                          <td className="px-4 py-3 font-mono text-xs text-graphite">
                            {product.reference}
                          </td>
                          <td className="px-4 py-3 font-medium text-graphite">
                            {product.name}
                          </td>
                          <td className="px-4 py-3">
                            <PriceDisplay amount={product.unit_price} tone="neutral" className="text-sm" />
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
                                className="inline-flex items-center gap-1 text-xs uppercase tracking-[0.08em] text-graphite hover:underline cursor-pointer"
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
                <CustomSelect
                  label="Filter by status"
                  value={orderStatusFilter}
                  tone="neutral"
                  onValueChange={setOrderStatusFilter}
                  options={[
                    { value: "", label: "All statuses" },
                    { value: "PENDING", label: "Pending" },
                    { value: "CONFIRMED", label: "Confirmed" },
                    { value: "COMPLETED", label: "Completed" },
                    { value: "CANCELLED", label: "Cancelled" },
                  ]}
                />
              </div>

              {orders.length === 0 ? (
                <EmptyState title="No orders found" tone="neutral" />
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
                            <PriceDisplay amount={order.total_price} tone="neutral" className="text-sm" />
                          </td>
                          <td className="px-4 py-3 text-xs uppercase tracking-[0.08em] text-muted">
                            {order.user_id ? "Account" : "Guest"}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-col gap-1.5">
                              <OrderStatusBadge status={order.status} tone="neutral" />
                              {ORDER_STATUS_NEXT[order.status].length > 1 && (
                                <div
                                  className="w-40"
                                  aria-busy={updatingOrderStatusIds.has(order.id)}
                                >
                                  <CustomSelect
                                    id={`order-status-${order.id}`}
                                    label="Change status"
                                    value={order.status}
                                    tone="neutral"
                                    disabled={updatingOrderStatusIds.has(order.id)}
                                    onValueChange={(value) =>
                                      void handleOrderStatusChange(order, value)
                                    }
                                    options={ORDER_STATUS_NEXT[order.status].map((status) => ({
                                      value: status,
                                      label:
                                        status.charAt(0) + status.slice(1).toLowerCase(),
                                    }))}
                                  />
                                  {updatingOrderStatusIds.has(order.id) && (
                                    <span role="status" className="text-[11px] text-muted">
                                      Updating status…
                                    </span>
                                  )}
                                </div>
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
                <Button size="sm" onClick={openCreateUser}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add user
                </Button>
              </div>

              <UserFormModal
                open={showUserForm}
                editing={Boolean(editingUserId)}
                saving={savingUser}
                canManageRoles={canManageRoles}
                form={userForm}
                error={userFormError}
                onChange={updateUserForm}
                onSubmit={handleSaveUser}
                onClose={closeUserForm}
              />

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
                          <p className="font-mono text-[10px] text-muted">{usr.id}</p>
                        </td>
                        <td className="px-4 py-3 text-graphite">{usr.phone}</td>
                        <td className="px-4 py-3 text-xs font-medium uppercase tracking-[0.08em] text-graphite">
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
                          <div className="flex flex-wrap justify-end gap-3 text-xs uppercase tracking-[0.08em]">
                            <button
                              type="button"
                              onClick={() => openEditUser(usr)}
                              className="text-graphite hover:underline cursor-pointer"
                            >
                              Edit
                            </button>
                            {canManageRoles && (
                              <button
                                type="button"
                                onClick={() => void handleToggleUserRole(usr)}
                                className="text-graphite hover:underline cursor-pointer"
                              >
                                {usr.role === "ADMIN" ? "Set USER" : "Promote ADMIN"}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleToggleUserActive(usr)}
                              className="text-muted hover:text-graphite hover:underline cursor-pointer"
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
                <EmptyState title="No feedback entries found" tone="neutral" />
              ) : (
                <div className="flex flex-col divide-y divide-line border border-line bg-cloud">
                  {feedbacks.map((fb) => (
                    <div
                      key={fb.id}
                      className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-start"
                    >
                      <div className="flex flex-col gap-1.5">
                        <div className="flex flex-wrap items-center gap-3 text-xs">
                          <span className="uppercase tracking-[0.1em] text-muted">
                            {fb.is_anonymous ? "Anonymous" : `User ${fb.user_id}`}
                          </span>
                          {fb.rating !== null && (
                            <span className="inline-flex items-center gap-1 font-medium text-graphite">
                              <Star className="h-3 w-3 fill-graphite text-graphite" />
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
