"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  BellRing,
  CalendarDays,
  ClipboardList,
  ContactRound,
  MapPin,
  MessageSquareText,
  Package,
  Pencil,
  Phone,
  Plus,
  Printer,
  Power,
  Shield,
  SlidersHorizontal,
  Star,
  Trash2,
  UserRound,
  UsersRound,
} from "lucide-react";
import { getProductImage } from "@/config/media";
import {
  feedbacksApi,
  notificationsApi,
  ordersApi,
  productsApi,
  usersApi,
  waitlistApi,
} from "@/lib/api/client";
import { formatApiErrorMessage } from "@/lib/api/errors";
import {
  productFormSchema,
  profileUpdateSchema,
  registerSchema,
} from "@/lib/validation/schemas";
import { cn, formatDate } from "@/lib/utils/format";
import {
  createBrowserPushSubscription,
  hasBrowserPushSubscription,
  requestBrowserPushPermission,
  supportsBrowserPush,
} from "@/lib/notifications/browser-push";
import { Button } from "@/components/ui/Button";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { Input } from "@/components/ui/Field";
import { PriceDisplay } from "@/components/ui/PriceDisplay";
import {
  EmptyState,
  LoadingState,
  OrderStatusBadge,
} from "@/components/ui/States";
import {
  ToastNotification,
  type ToastNotificationItem,
} from "@/components/ui/ToastNotification";
import { useAuth } from "@/features/auth/AuthContext";
import { ProductFormModal, type ProductFormValues } from "@/features/admin/ProductFormModal";
import { DeleteConfirmationModal } from "@/features/admin/DeleteConfirmationModal";
import { UserFormModal, type UserFormValues } from "@/features/admin/UserFormModal";
import { OrderPrintPreview } from "@/features/admin/OrderPrintPreview";
import type {
  FeedbackResponse,
  OrderResponse,
  OrderStatus,
  ProductResponse,
  UserResponse,
  UserRole,
  UserUpdateRequest,
  WaitlistEntryResponse,
} from "@/types/api";

type AdminTab = "products" | "orders" | "users" | "feedbacks" | "waitlist";
type PendingAdminDelete =
  | { kind: "product"; product: ProductResponse }
  | { kind: "order"; order: OrderResponse }
  | { kind: "user"; user: UserResponse }
  | { kind: "feedback"; id: string };

function getDeleteItemLabel(target: PendingAdminDelete): string {
  switch (target.kind) {
    case "product":
      return `product ${target.product.reference}`;
    case "order":
      return `order ${target.order.id.slice(0, 8)}`;
    case "user":
      return `user ${target.user.phone}`;
    case "feedback":
      return "this feedback entry";
  }
}

const ORDER_STATUSES: OrderStatus[] = [
  "PENDING",
  "CONFIRMED",
  "COMPLETED",
  "CANCELLED",
];

function isAllowedOrderStatus(_current: OrderStatus, next: string): next is OrderStatus {
  return ORDER_STATUSES.some((status) => status === next);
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
  const [tab, setTab] = useState<AdminTab>("orders");
  const [notification, setNotification] = useState<ToastNotificationItem | null>(null);
  const notificationId = useRef(0);
  const [pendingDelete, setPendingDelete] = useState<PendingAdminDelete | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [pushStatus, setPushStatus] = useState<
    "checking" | "enabled" | "disabled" | "enabling" | "blocked" | "unsupported" | "unavailable"
  >("checking");
  const [pushPublicKey, setPushPublicKey] = useState<string | null>(null);

  // Collections
  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [users, setUsers] = useState<UserResponse[]>([]);
  const [feedbacks, setFeedbacks] = useState<FeedbackResponse[]>([]);
  const [waitlistEntries, setWaitlistEntries] = useState<WaitlistEntryResponse[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [orderStatusFilter, setOrderStatusFilter] = useState("");
  const [orderProductFilter, setOrderProductFilter] = useState("");
  const [waitlistProductFilter, setWaitlistProductFilter] = useState("");
  const [fbUserIdFilter, setFbUserIdFilter] = useState("");
  const [updatingOrderStatusIds, setUpdatingOrderStatusIds] = useState<Set<string>>(
    new Set(),
  );
  const [editingOrderStatusId, setEditingOrderStatusId] = useState<string | null>(null);
  const [orderToPrint, setOrderToPrint] = useState<OrderResponse | null>(null);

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
    order_type: "PRE_ORDER",
    is_customizable: true,
    customization_opens_at: "",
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

  const notify = useCallback((tone: "error" | "success", message: string) => {
    setNotification({ id: ++notificationId.current, tone, message });
  }, []);
  const dismissNotification = useCallback((id: number) => {
    setNotification((current) => (current?.id === id ? null : current));
  }, []);

  useEffect(() => {
    if (!canManageRoles) return;
    if (!supportsBrowserPush()) {
      setPushStatus("unsupported");
      return;
    }

    let active = true;
    void Promise.all([
      hasBrowserPushSubscription(),
      notificationsApi.getPushPublicKey(),
    ])
      .then(([hasSubscription, { public_key }]) => {
        if (!active) return;
        setPushPublicKey(public_key);
        setPushStatus(
          !public_key ? "unavailable" : hasSubscription ? "enabled" : "disabled",
        );
      })
      .catch((err: unknown) => {
        if (!active) return;
        setPushStatus("unavailable");
        notify("error", formatApiErrorMessage(err, "Unable to check browser notification status."));
      });
    return () => {
      active = false;
    };
  }, [canManageRoles, notify]);

  const handleEnableBrowserAlerts = async () => {
    if (!pushPublicKey) {
      setPushStatus("unavailable");
      notify("error", "Browser push notifications are not configured on the server.");
      return;
    }

    setPushStatus("enabling");
    try {
      const permissionGranted = await requestBrowserPushPermission();
      if (!permissionGranted) {
        setPushStatus("blocked");
        return;
      }

      const subscription = await createBrowserPushSubscription(pushPublicKey);
      await notificationsApi.registerPushSubscription(subscription);
      setPushStatus("enabled");
      notify("success", "Browser alerts are enabled on this device.");
    } catch (err) {
      setPushStatus("disabled");
      notify("error", formatApiErrorMessage(err, "Unable to enable browser alerts."));
    }
  };

  const loadAll = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);
    try {
      const [prodRes, ordRes, usrRes, fbRes, waitlistRes] = await Promise.all([
        productsApi.list({ include_inactive: true, page: 1, page_size: 100 }),
        ordersApi.list({
          status: (orderStatusFilter as OrderStatus) || undefined,
          product_id: orderProductFilter || undefined,
          page: 1,
          page_size: 100,
        }),
        usersApi.list({ page: 1, page_size: 100 }),
        feedbacksApi.list({
          user_id: fbUserIdFilter.trim() || undefined,
          page: 1,
          page_size: 100,
        }),
        waitlistApi.list({
          product_id: waitlistProductFilter || undefined,
          page: 1,
          page_size: 100,
        }),
      ]);
      setProducts(prodRes.items);
      setOrders(ordRes.items);
      setUsers(usrRes.items);
      setFeedbacks(fbRes.items);
      setWaitlistEntries(waitlistRes.items);
    } catch (err) {
      notify("error", formatApiErrorMessage(err, "Unable to load admin data."));
    } finally {
      if (showLoader) setLoading(false);
    }
  }, [
    orderStatusFilter,
    orderProductFilter,
    waitlistProductFilter,
    fbUserIdFilter,
    notify,
  ]);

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
      order_type: "PRE_ORDER",
      is_customizable: true,
      customization_opens_at: "",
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
      unit_price: product.unit_price ?? "",
      quantity: String(product.quantity),
      available_colors: product.available_colors.join(", "),
      available_sizes: product.available_sizes.join(", "),
      description: product.description ?? "",
      is_active: product.is_active,
      order_type: product.order_type,
      is_customizable: product.is_customizable,
      customization_opens_at: product.customization_opens_at ?? "",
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
    setProductForm((current) => ({
      ...current,
      [field]: value,
      ...(field === "order_type" && value !== "WAITLIST"
        ? { is_customizable: true, customization_opens_at: "" }
        : {}),
    }));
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
      order_type: parsed.data.order_type,
      is_customizable: parsed.data.is_customizable,
      customization_opens_at: parsed.data.customization_opens_at || null,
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

  const requestDeleteProduct = (product: ProductResponse) => {
    setPendingDelete({ kind: "product", product });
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
    if (order.status === nextStatusValue) {
      setEditingOrderStatusId(null);
      return;
    }

    setUpdatingOrderStatusIds((current) => new Set(current).add(order.id));
    try {
      const updatedOrder = await ordersApi.update(order.id, { status: nextStatusValue });
      setEditingOrderStatusId(null);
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

  const requestDeleteOrder = (order: OrderResponse) => {
    setPendingDelete({ kind: "order", order });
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
    try {
      await usersApi.update(usr.id, { role: nextRole });
      notify("success", `Updated ${usr.phone} role to ${nextRole}.`);
      await loadAll();
    } catch (err) {
      notify("error", formatApiErrorMessage(err, "Unable to update role."));
    }
  };

  const handleToggleUserActive = async (usr: UserResponse) => {
    try {
      await usersApi.update(usr.id, { is_active: !usr.is_active });
      notify("success", `${usr.phone} is now ${!usr.is_active ? "active" : "deactivated"}.`);
      await loadAll();
    } catch (err) {
      notify("error", formatApiErrorMessage(err, "Unable to update account status."));
    }
  };

  const requestDeleteUser = (user: UserResponse) => {
    setPendingDelete({ kind: "user", user });
  };

  /* ---------------- Feedback Handlers ---------------- */
  const requestDeleteFeedback = (id: string) => {
    setPendingDelete({ kind: "feedback", id });
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    try {
      switch (pendingDelete.kind) {
        case "product":
          await productsApi.remove(pendingDelete.product.id);
          notify("success", `Deleted product ${pendingDelete.product.reference}.`);
          await loadAll(false);
          break;
        case "order":
          await ordersApi.remove(pendingDelete.order.id);
          notify("success", "Order deleted.");
          await loadAll(false);
          break;
        case "user":
          await usersApi.remove(pendingDelete.user.id);
          notify(
            "success",
            `Deleted user ${pendingDelete.user.phone}. Historical orders preserved.`,
          );
          await loadAll();
          break;
        case "feedback":
          await feedbacksApi.remove(pendingDelete.id);
          notify("success", "Feedback entry removed.");
          await loadAll();
          break;
      }
    } catch (err) {
      const fallbackMessage =
        pendingDelete.kind === "product"
          ? "Unable to delete product."
          : pendingDelete.kind === "order"
            ? "Unable to delete order."
            : pendingDelete.kind === "user"
              ? "Unable to delete user."
              : "Unable to delete feedback.";
      notify("error", formatApiErrorMessage(err, fallbackMessage));
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  };

  const metrics = [
    { label: "Products", count: products.length, icon: Package },
    { label: "Orders", count: orders.length, icon: ClipboardList },
    { label: "Users", count: users.length, icon: UsersRound },
    { label: "Feedback", count: feedbacks.length, icon: MessageSquareText },
  ];

  const tabs: Array<{
    id: AdminTab;
    label: string;
    count: number;
    icon: typeof Package;
  }> = [
    { id: "products", label: "Products", count: products.length, icon: Package },
    { id: "orders", label: "Orders", count: orders.length, icon: ClipboardList },
    {
      id: "waitlist",
      label: "Waitlist",
      count: waitlistEntries.length,
      icon: ContactRound,
    },
    { id: "users", label: "Users", count: users.length, icon: UsersRound },
    {
      id: "feedbacks",
      label: "Feedback",
      count: feedbacks.length,
      icon: MessageSquareText,
    },
  ];
  const productFilterOptions = [
    { value: "", label: "All products" },
    ...products.map((product) => ({
      value: product.id,
      label: `${product.reference} · ${product.name}`,
    })),
  ];

  return (
    <div className="flex flex-col gap-6">
      <ToastNotification
        notification={notification}
        onDismiss={dismissNotification}
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {metrics.map(({ label, count, icon: Icon }) => (
          <div
            key={label}
            className="group rounded-md border border-line bg-cloud p-4 transition-colors duration-200 hover:border-line-strong sm:p-5"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted sm:text-[11px]">
                {label}
              </p>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xs bg-stone-light text-graphite transition-colors group-hover:bg-black group-hover:text-cloud">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-3 font-heading text-3xl font-medium leading-none tabular-nums tracking-[-0.04em] text-graphite sm:text-4xl">
              {count}
            </p>
          </div>
        ))}
      </div>

      {canManageRoles && (
        <div className="flex flex-col gap-3 rounded-md border border-line bg-cloud p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xs bg-stone-light text-graphite">
              <BellRing className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-medium text-graphite">Admin browser alerts</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Get notified on this device when someone joins a waitlist or submits an order.
              </p>
              {pushStatus === "enabled" && (
                <p className="mt-1.5 text-xs font-medium text-success">
                  Alerts are enabled on this device.
                </p>
              )}
              {pushStatus === "blocked" && (
                <p className="mt-1.5 text-xs font-medium text-warning">
                  Notifications are blocked. Allow them in your browser settings to receive alerts.
                </p>
              )}
              {pushStatus === "unsupported" && (
                <p className="mt-1.5 text-xs font-medium text-warning">
                  This browser does not support push notifications.
                </p>
              )}
              {pushStatus === "unavailable" && (
                <p className="mt-1.5 text-xs font-medium text-warning">
                  Browser push notifications are not configured on the server.
                </p>
              )}
            </div>
          </div>
          {pushStatus !== "enabled" &&
            pushStatus !== "blocked" &&
            pushStatus !== "unsupported" &&
            pushStatus !== "unavailable" && (
              <Button
                size="sm"
                variant="secondary"
                loading={pushStatus === "enabling"}
                disabled={pushStatus === "checking" || pushStatus === "enabling"}
                onClick={() => void handleEnableBrowserAlerts()}
              >
                <BellRing className="h-4 w-4" aria-hidden="true" />
                Enable alerts
              </Button>
            )}
        </div>
      )}

      <div
        className="grid grid-cols-2 gap-2 border-b border-line pb-3 sm:flex sm:gap-1 sm:pb-0"
        role="tablist"
        aria-label="Administration sections"
      >
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={cn(
              "inline-flex items-center justify-center gap-2.5 rounded-sm border border-b-2 border-transparent px-3 py-3 text-xs font-medium uppercase tracking-[0.1em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-graphite/30 cursor-pointer sm:-mb-px sm:shrink-0 sm:justify-start sm:rounded-t-sm sm:px-4",
              tab === item.id
                ? "border-x-line border-t-line border-b-navy bg-cloud text-graphite"
                : "text-muted hover:bg-cloud/60 hover:text-graphite",
            )}
          >
            <item.icon className="h-4 w-4" aria-hidden="true" />
            {item.label}
            <span
              className={cn(
                "min-w-5 rounded-full px-1.5 py-0.5 text-center text-[10px] tabular-nums",
                tab === item.id
                  ? "bg-black text-cloud"
                  : "bg-stone-light text-muted",
              )}
            >
              {item.count}
            </span>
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
              <div className="flex flex-col gap-4 border border-line bg-cloud p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted">
                    Catalog management
                  </p>
                  <div className="mt-1 flex items-center gap-2.5">
                    <h2 className="font-heading text-xl font-medium text-graphite">
                      Products
                    </h2>
                    <span className="rounded-full bg-stone-light px-2 py-0.5 text-[10px] font-semibold tabular-nums text-graphite">
                      {products.length}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    Manage catalog details, inventory, and visibility.
                  </p>
                </div>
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
                <div className="grid gap-4 xl:grid-cols-2">
                  {products.map((product) => {
                    const image = getProductImage(product);

                    return (
                      <article
                        key={product.id}
                        className="rounded-md border border-line bg-cloud p-4 transition-shadow duration-200 hover:shadow-[0_4px_18px_rgba(0,0,0,0.06)] sm:p-5"
                      >
                        <div className="flex gap-4">
                          <div className="relative h-28 w-24 shrink-0 overflow-hidden rounded-sm border border-line bg-stone-light sm:h-32 sm:w-28">
                            <Image
                              src={image.src}
                              alt={image.alt}
                              fill
                              unoptimized
                              sizes="112px"
                              className="object-cover transition-transform duration-300 hover:scale-[1.03]"
                            />
                          </div>

                          <div className="flex min-w-0 flex-1 flex-col">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-muted">
                                  {product.reference}
                                </p>
                                <h3 className="mt-1 break-words font-heading text-lg font-medium leading-snug text-graphite">
                                  {product.name}
                                </h3>
                              </div>
                              <span
                                className={cn(
                                  "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold",
                                  product.is_active
                                    ? "border-success/20 bg-success-bg text-success"
                                    : "border-line bg-stone-light text-muted",
                                )}
                              >
                                <span
                                  className={cn(
                                    "h-1.5 w-1.5 rounded-full",
                                    product.is_active ? "bg-success" : "bg-muted",
                                  )}
                                  aria-hidden="true"
                                />
                                {product.is_active ? "Active" : "Inactive"}
                              </span>
                            </div>

                            {product.unit_price !== null && (
                              <PriceDisplay
                                amount={product.unit_price}
                                tone="neutral"
                                className="mt-3 block text-base font-semibold"
                              />
                            )}
                          </div>
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-3 border-y border-line py-3 sm:grid-cols-3">
                          <div>
                            <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-muted">
                              Inventory
                            </p>
                            <p
                              className={cn(
                                "mt-1 text-xs font-medium tabular-nums",
                                product.quantity > 0 ? "text-graphite" : "text-danger",
                              )}
                            >
                              {product.quantity > 0
                                ? `${product.quantity} in stock`
                                : "Out of stock"}
                            </p>
                          </div>
                          <div>
                            <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-muted">
                              Customer action
                            </p>
                            <p className="mt-1 text-xs font-medium text-graphite">
                              {product.order_type === "PRE_ORDER"
                                ? "Pre-Order"
                                : product.order_type === "WAITLIST"
                                  ? product.is_customizable
                                    ? "Waitlist"
                                    : `Waitlist · Opens ${product.customization_opens_at}`
                                  : "Order"}
                            </p>
                          </div>
                          <div>
                            <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-muted">
                              Colors
                            </p>
                            <p
                              className="mt-1 truncate text-xs text-graphite"
                              title={product.available_colors.join(", ")}
                            >
                              {product.available_colors.length
                                ? product.available_colors.join(" · ")
                                : "Not specified"}
                            </p>
                          </div>
                          <div className="col-span-2 sm:col-span-1">
                            <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-muted">
                              Sizes
                            </p>
                            <p
                              className="mt-1 truncate text-xs text-graphite"
                              title={product.available_sizes.join(", ")}
                            >
                              {product.available_sizes.length
                                ? product.available_sizes.join(" · ")
                                : "Not specified"}
                            </p>
                          </div>
                        </div>

                        <footer className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => openEditProduct(product)}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-xs border border-line-strong bg-cloud px-3 text-[10px] font-semibold uppercase tracking-[0.06em] text-graphite transition-colors hover:bg-stone-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-graphite/25 cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit product
                          </button>
                          <button
                            type="button"
                            onClick={() => requestDeleteProduct(product)}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-xs px-3 text-[10px] font-semibold uppercase tracking-[0.06em] text-danger transition-colors hover:bg-danger-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/25 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Delete
                          </button>
                        </footer>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ORDERS TAB */}
          {tab === "orders" && (
            <div className="flex flex-col gap-5">
              <section className="overflow-visible rounded-lg border border-line bg-cloud shadow-[0_2px_10px_rgba(0,0,0,0.035)]">
                <div className="h-1 rounded-t-lg bg-navy" aria-hidden="true" />
                <div className="grid gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(24rem,0.9fr)] lg:items-center lg:gap-8">
                  <div className="flex min-w-0 items-center gap-4">
                    <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-stone-light text-graphite">
                      <ClipboardList className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                        Order management
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2.5">
                        <h2 className="font-heading text-xl font-medium text-graphite">
                          Preorders
                        </h2>
                        <span
                          className="rounded-full bg-stone-light px-2.5 py-1 text-[11px] font-medium tabular-nums text-graphite"
                          aria-live="polite"
                        >
                          {orders.length} {orders.length === 1 ? "order" : "orders"}
                        </span>
                      </div>
                      <p className="mt-1 text-sm leading-relaxed text-muted">
                        Review customer details, update status, or print a packing sheet.
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <CustomSelect
                      label="Filter by product"
                      value={orderProductFilter}
                      tone="neutral"
                      onValueChange={setOrderProductFilter}
                      options={productFilterOptions}
                    />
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
                </div>
              </section>

              {orders.length === 0 ? (
                <EmptyState
                  title="No orders found"
                  description={
                    orderStatusFilter || orderProductFilter
                      ? "Try selecting another order status or product."
                      : "New preorders will appear here."
                  }
                  tone="neutral"
                />
              ) : (
                <div className="grid gap-4">
                  {orders.map((order) => {
                    const orderedProduct = products.find(
                      (product) => product.id === order.product_id,
                    );
                    const isUpdating = updatingOrderStatusIds.has(order.id);

                    return (
                      <article
                        key={order.id}
                        aria-labelledby={`order-heading-${order.id}`}
                        className="rounded-md border border-line bg-cloud p-4 transition-shadow duration-200 hover:shadow-[0_4px_18px_rgba(0,0,0,0.06)] sm:p-5"
                      >
                        <header className="flex flex-col gap-3 border-b border-line pb-4 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                              <h3
                                id={`order-heading-${order.id}`}
                                title={order.id}
                                className="max-w-full truncate font-mono text-xs font-medium text-graphite"
                              >
                                ORDER {order.id}
                              </h3>
                              <span className="border-l border-line pl-3 text-[11px] uppercase tracking-[0.08em] text-muted">
                                {order.user_id ? "Account" : "Guest"}
                              </span>
                            </div>
                            <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-muted">
                              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                              {formatDate(order.created_at)}
                            </p>
                          </div>
                          <OrderStatusBadge status={order.status} tone="neutral" />
                        </header>

                        <div className="grid gap-5 py-4 sm:grid-cols-2 xl:grid-cols-[1.2fr_1fr_auto]">
                          <section aria-label="Customer information">
                            <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-muted">
                              Customer
                            </p>
                            <p className="mt-1.5 font-medium text-graphite">
                              {order.customer_first_name} {order.customer_last_name}
                            </p>
                            <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted">
                              <Phone className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>
                                Delivery number: {order.delivery_number}
                              </span>
                            </p>
                            <p className="mt-1 flex items-start gap-1.5 text-xs leading-relaxed text-muted">
                              <MapPin className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>{order.delivery_address}</span>
                            </p>
                          </section>

                          <section aria-label="Ordered product">
                            <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-muted">
                              Item
                            </p>
                            <p className="mt-1.5 inline-flex items-start gap-1.5 font-medium text-graphite">
                              <Package className="mt-0.5 h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                              <span>
                                {orderedProduct?.name ?? "Product details unavailable"}
                                {orderedProduct && (
                                  <span className="ml-1 font-mono text-[10px] font-normal text-muted">
                                    {orderedProduct.reference}
                                  </span>
                                )}
                              </span>
                            </p>
                            <p className="mt-1 text-xs text-muted">
                              Qty {order.quantity}
                              {order.selected_color ? ` · ${order.selected_color}` : ""}
                              {order.selected_size ? ` · ${order.selected_size}` : ""}
                            </p>
                          </section>

                          <section className="sm:col-span-2 xl:col-span-1 xl:min-w-32 xl:text-right">
                            <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-muted">
                              Order total
                            </p>
                            <PriceDisplay
                              amount={order.total_price}
                              tone="neutral"
                              className="mt-1 block text-lg font-medium"
                            />
                          </section>
                        </div>

                        <footer className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-end sm:justify-between">
                          {editingOrderStatusId === order.id ? (
                            <div
                              className="flex w-full flex-col gap-2 sm:max-w-64 sm:flex-row sm:items-end"
                              aria-busy={isUpdating}
                            >
                              <div className="min-w-0 flex-1">
                                <CustomSelect
                                  id={`order-status-${order.id}`}
                                  label="New status"
                                  value={order.status}
                                  tone="neutral"
                                  disabled={isUpdating}
                                  onValueChange={(value) =>
                                    void handleOrderStatusChange(order, value)
                                  }
                                  options={ORDER_STATUSES.map((status) => ({
                                    value: status,
                                    label: status.charAt(0) + status.slice(1).toLowerCase(),
                                  }))}
                                />
                                {isUpdating && (
                                  <span role="status" className="mt-1 block text-[11px] text-muted">
                                    Updating status…
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => setEditingOrderStatusId(null)}
                                disabled={isUpdating}
                                className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xs px-3 text-xs font-medium text-muted transition-colors hover:bg-stone-light hover:text-graphite focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-graphite/25 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setEditingOrderStatusId(order.id)}
                              aria-label={`Change status for order ${order.id}`}
                              className="inline-flex min-h-10 items-center gap-1.5 self-start rounded-xs border border-line-strong bg-cloud px-3.5 text-xs font-medium text-graphite transition-colors hover:bg-stone-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-graphite/25 cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              Change status
                            </button>
                          )}

                          <div className="flex flex-wrap gap-2 sm:justify-end">
                            <button
                              type="button"
                              onClick={() => setOrderToPrint(order)}
                              className="inline-flex min-h-10 items-center gap-1.5 rounded-xs border border-line-strong bg-cloud px-3.5 text-xs font-medium text-graphite transition-colors hover:bg-stone-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/25 cursor-pointer"
                            >
                              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                              Print Order
                            </button>
                            <button
                              type="button"
                              onClick={() => requestDeleteOrder(order)}
                              className="inline-flex min-h-10 items-center gap-1.5 rounded-xs px-3 text-xs font-medium text-danger transition-colors hover:bg-danger-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/25 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Delete
                            </button>
                          </div>
                        </footer>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* USERS TAB */}
          {tab === "users" && (
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-4 border border-line bg-cloud p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted">
                    Account directory
                  </p>
                  <div className="mt-1 flex items-center gap-2.5">
                    <h2 className="font-heading text-xl font-medium text-graphite">Users</h2>
                    <span className="rounded-full bg-stone-light px-2 py-0.5 text-[10px] font-semibold tabular-nums text-graphite">
                      {users.length}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    Review account details, access, and status.
                  </p>
                </div>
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

              {users.length === 0 ? (
                <EmptyState
                  title="No user accounts found"
                  description="New customer accounts will appear here."
                  tone="neutral"
                />
              ) : (
                <div className="grid gap-4 xl:grid-cols-2">
                  {users.map((usr) => (
                    <article
                      key={usr.id}
                      className="rounded-md border border-line bg-cloud p-4 transition-shadow duration-200 hover:shadow-[0_4px_18px_rgba(0,0,0,0.06)] sm:p-5"
                    >
                      <header className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-black text-sm font-semibold uppercase tracking-wide text-cloud">
                            {(usr.first_name.charAt(0) + usr.last_name.charAt(0)).toUpperCase() || (
                              <UserRound className="h-5 w-5" aria-hidden="true" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <h3 className="truncate font-medium text-graphite">
                              {usr.first_name} {usr.last_name}
                            </h3>
                            <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-muted">
                              <Phone className="h-3 w-3" aria-hidden="true" />
                              {usr.phone}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-stone-light/70 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-graphite">
                            {usr.role === "ADMIN" && (
                              <Shield className="h-3 w-3" aria-hidden="true" />
                            )}
                            {usr.role === "ADMIN" ? "Administrator" : "User"}
                          </span>
                          <span
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold",
                              usr.is_active
                                ? "border-success/20 bg-success-bg text-success"
                                : "border-danger/20 bg-danger-bg text-danger",
                            )}
                          >
                            <span
                              className={cn(
                                "h-1.5 w-1.5 rounded-full",
                                usr.is_active ? "bg-success" : "bg-danger",
                              )}
                              aria-hidden="true"
                            />
                            {usr.is_active ? "Active" : "Inactive"}
                          </span>
                        </div>
                      </header>

                      <div className="mt-4 flex flex-col gap-1 border-t border-line pt-3">
                        <span className="text-[9px] font-semibold uppercase tracking-[0.12em] text-muted">
                          Account ID
                        </span>
                        <code className="break-all font-mono text-[10px] text-graphite">
                          {usr.id}
                        </code>
                      </div>

                      <footer className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
                        <button
                          type="button"
                          onClick={() => openEditUser(usr)}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-xs border border-line-strong bg-cloud px-3 text-[10px] font-semibold uppercase tracking-[0.06em] text-graphite transition-colors hover:bg-stone-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-graphite/25 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </button>
                        {canManageRoles && (
                          <button
                            type="button"
                            onClick={() => void handleToggleUserRole(usr)}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-xs border border-line bg-cloud px-3 text-[10px] font-semibold uppercase tracking-[0.06em] text-graphite transition-colors hover:bg-stone-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-graphite/25 cursor-pointer"
                          >
                            <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                            {usr.role === "ADMIN" ? "Set as user" : "Make admin"}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleToggleUserActive(usr)}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-xs border border-line bg-cloud px-3 text-[10px] font-semibold uppercase tracking-[0.06em] text-graphite transition-colors hover:bg-stone-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-graphite/25 cursor-pointer"
                        >
                          <Power className="h-3.5 w-3.5" aria-hidden="true" />
                          {usr.is_active ? "Deactivate" : "Activate"}
                        </button>
                        <button
                          type="button"
                          onClick={() => requestDeleteUser(usr)}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-xs px-3 text-[10px] font-semibold uppercase tracking-[0.06em] text-danger transition-colors hover:bg-danger-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/25 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Delete
                        </button>
                      </footer>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* FEEDBACKS TAB */}
          {tab === "feedbacks" && (
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-4 border border-line bg-cloud p-4 sm:flex-row sm:items-end sm:justify-between sm:p-5">
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted">
                    Customer voices
                  </p>
                  <div className="mt-1 flex items-center gap-2.5">
                    <h2 className="font-heading text-xl font-medium text-graphite">
                      Feedback
                    </h2>
                    <span className="rounded-full bg-stone-light px-2 py-0.5 text-[10px] font-semibold tabular-nums text-graphite">
                      {feedbacks.length}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    Read and moderate feedback submitted by customers.
                  </p>
                </div>
                <div className="flex w-full flex-col gap-2 sm:max-w-md sm:flex-row sm:items-end">
                  <div className="flex-1">
                    <Input
                      label="Filter by user UUID"
                      placeholder="Paste a user UUID"
                      value={fbUserIdFilter}
                      onChange={(e) => setFbUserIdFilter(e.target.value)}
                    />
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="h-[42px]"
                    onClick={() => void loadAll()}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    Apply filter
                  </Button>
                </div>
              </div>

              {feedbacks.length === 0 ? (
                <EmptyState
                  title="No feedback entries found"
                  description="Submitted customer notes will appear here."
                  tone="neutral"
                />
              ) : (
                <div className="grid gap-4 xl:grid-cols-2">
                  {feedbacks.map((fb) => (
                    <article
                      key={fb.id}
                      className="flex flex-col rounded-md border border-line bg-cloud p-4 transition-shadow duration-200 hover:shadow-[0_4px_18px_rgba(0,0,0,0.06)] sm:p-5"
                    >
                      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-stone-light text-graphite">
                            <MessageSquareText className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold uppercase tracking-[0.09em] text-graphite">
                              {fb.is_anonymous ? "Anonymous feedback" : "Customer feedback"}
                            </p>
                            {!fb.is_anonymous && fb.user_id && (
                              <p
                                title={fb.user_id}
                                className="mt-0.5 truncate font-mono text-[10px] text-muted"
                              >
                                {fb.user_id}
                              </p>
                            )}
                          </div>
                        </div>
                        <time
                          dateTime={fb.created_at}
                          className="inline-flex items-center gap-1.5 text-xs text-muted"
                        >
                          <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                          {formatDate(fb.created_at)}
                        </time>
                      </header>

                      <div className="flex flex-1 flex-col py-4">
                        {fb.rating !== null && (
                          <span className="mb-2 inline-flex items-center gap-1.5 self-start rounded-full border border-line bg-stone-light/70 px-2.5 py-1 text-[11px] font-medium text-graphite">
                            <Star
                              className="h-3.5 w-3.5 fill-black text-black"
                              aria-hidden="true"
                            />
                            {fb.rating} / 5
                          </span>
                        )}
                        <p className="whitespace-pre-wrap text-sm leading-[1.7] text-graphite">
                          {fb.content}
                        </p>
                      </div>

                      <footer className="border-t border-line pt-3">
                        <button
                          type="button"
                          onClick={() => requestDeleteFeedback(fb.id)}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-xs px-3 text-[10px] font-semibold uppercase tracking-[0.06em] text-danger transition-colors hover:bg-danger-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/25 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Delete feedback
                        </button>
                      </footer>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "waitlist" && (
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-4 border border-line bg-cloud p-4 sm:flex-row sm:items-end sm:justify-between sm:p-5">
                <div className="flex flex-col gap-2">
                  <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted">
                    Customer interest
                  </p>
                  <div className="flex items-center gap-2.5">
                    <h2 className="font-heading text-xl font-medium text-graphite">
                      Product waitlist
                    </h2>
                    <span className="rounded-full bg-stone-light px-2 py-0.5 text-[10px] font-semibold tabular-nums text-graphite">
                      {waitlistEntries.length}
                    </span>
                  </div>
                  <p className="text-sm text-muted">
                    Customer signups do not reserve inventory.
                  </p>
                </div>
                <div className="w-full sm:w-72">
                  <CustomSelect
                    label="Filter by product"
                    value={waitlistProductFilter}
                    tone="neutral"
                    onValueChange={setWaitlistProductFilter}
                    options={productFilterOptions}
                  />
                </div>
              </div>

              {waitlistEntries.length === 0 ? (
                <EmptyState
                  title="No waitlist entries yet"
                  description={
                    waitlistProductFilter
                      ? "No signups for this product yet."
                      : "Customer signups for waitlist products will appear here."
                  }
                  tone="neutral"
                />
              ) : (
                <div className="grid gap-4 xl:grid-cols-2">
                  {waitlistEntries.map((entry) => (
                    <article
                      key={entry.id}
                      className="rounded-md border border-line bg-cloud p-4 sm:p-5"
                    >
                      <header className="flex items-start justify-between gap-3 border-b border-line pb-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-stone-light text-graphite">
                            <ContactRound className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <h3 className="truncate text-sm font-semibold text-graphite">
                              {entry.first_name} {entry.last_name}
                            </h3>
                            <p className="mt-0.5 truncate font-mono text-[10px] text-muted">
                              {entry.product_reference} · {entry.product_name}
                            </p>
                          </div>
                        </div>
                        <time
                          dateTime={entry.created_at}
                          className="shrink-0 text-xs text-muted"
                        >
                          {formatDate(entry.created_at)}
                        </time>
                      </header>
                      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <dt className="text-[9px] font-semibold uppercase tracking-[0.12em] text-muted">
                            Delivery number
                          </dt>
                          <dd className="mt-1 text-graphite">{entry.delivery_number}</dd>
                        </div>
                        <div>
                          <dt className="text-[9px] font-semibold uppercase tracking-[0.12em] text-muted">
                            Selection
                          </dt>
                          <dd className="mt-1 text-graphite">
                            {[entry.selected_color, entry.selected_size]
                              .filter(Boolean)
                              .join(" · ") || "Not specified"}
                          </dd>
                        </div>
                      </dl>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
      <OrderPrintPreview
        order={orderToPrint}
        product={
          orderToPrint
            ? products.find((product) => product.id === orderToPrint.product_id) ?? null
            : null
        }
        onClose={() => setOrderToPrint(null)}
      />
      <DeleteConfirmationModal
        open={pendingDelete !== null}
        itemLabel={pendingDelete ? getDeleteItemLabel(pendingDelete) : "this item"}
        isSubmitting={deleting}
        onCancel={() => {
          if (!deleting) setPendingDelete(null);
        }}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
