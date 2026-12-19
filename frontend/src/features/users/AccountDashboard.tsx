"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Pencil, Star, Trash2 } from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";
import { feedbacksApi, ordersApi, usersApi } from "@/lib/api/client";
import { formatApiErrorMessage } from "@/lib/api/errors";
import { feedbackSchema, profileUpdateSchema } from "@/lib/validation/schemas";
import { cn, formatDate, formatDateTime } from "@/lib/utils/format";
import { Button } from "@/components/ui/Button";
import { Input, Select, Textarea } from "@/components/ui/Field";
import { PriceDisplay } from "@/components/ui/PriceDisplay";
import {
  EmptyState,
  ErrorState,
  InlineAlert,
  LoadingState,
  OrderStatusBadge,
} from "@/components/ui/States";
import type { FeedbackResponse, OrderResponse, UserResponse } from "@/types/api";

type Tab = "profile" | "orders" | "feedback";

export function AccountDashboard({ initialUser }: { initialUser: UserResponse }) {
  const { setUser } = useAuth();
  const [activeTab, setActiveTab] = useState<Tab>("orders");

  // Profile state
  const [profile, setProfile] = useState({
    first_name: initialUser.first_name,
    last_name: initialUser.last_name,
    age: String(initialUser.age),
    phone: initialUser.phone,
    home_address: initialUser.home_address,
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);

  // Orders state
  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);

  // Own feedback state
  const [myFeedbacks, setMyFeedbacks] = useState<FeedbackResponse[]>([]);
  const [fbLoading, setFbLoading] = useState(false);
  const [fbError, setFbError] = useState<string | null>(null);
  const [editingFbId, setEditingFbId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [editRating, setEditRating] = useState("");

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrdersError(null);
    try {
      const res = await ordersApi.list({ page: 1, page_size: 50 });
      setOrders(res.items);
    } catch (err) {
      setOrdersError(formatApiErrorMessage(err, "Unable to load your order history."));
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  const loadMyFeedbacks = useCallback(async () => {
    setFbLoading(true);
    setFbError(null);
    try {
      // Backend restricts `?user_id=` filtering to ADMIN, so filter public pages client-side
      const res = await feedbacksApi.list({ page: 1, page_size: 100 });
      setMyFeedbacks(res.items.filter((item) => item.user_id === initialUser.id));
    } catch (err) {
      setFbError(formatApiErrorMessage(err, "Unable to load your feedback entries."));
    } finally {
      setFbLoading(false);
    }
  }, [initialUser.id]);

  useEffect(() => {
    void loadOrders();
    void loadMyFeedbacks();
  }, [loadOrders, loadMyFeedbacks]);

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);

    const parsed = profileUpdateSchema.safeParse(profile);
    if (!parsed.success) {
      setProfileError(parsed.error.issues[0]?.message ?? "Check your profile fields.");
      return;
    }

    setSavingProfile(true);
    try {
      const updated = await usersApi.update(initialUser.id, parsed.data);
      setUser(updated);
      setProfile({
        first_name: updated.first_name,
        last_name: updated.last_name,
        age: String(updated.age),
        phone: updated.phone,
        home_address: updated.home_address,
      });
      setProfileSuccess(
        "Profile updated. Existing historical orders keep their original customer snapshot.",
      );
    } catch (err) {
      setProfileError(formatApiErrorMessage(err, "Unable to update profile."));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveFeedback = async (id: string) => {
    const parsed = feedbackSchema.safeParse({ content: editContent, rating: editRating });
    if (!parsed.success) {
      setFbError(parsed.error.issues[0]?.message ?? "Invalid feedback.");
      return;
    }
    try {
      await feedbacksApi.update(id, {
        content: parsed.data.content,
        rating: parsed.data.rating ? Number(parsed.data.rating) : null,
      });
      setEditingFbId(null);
      await loadMyFeedbacks();
    } catch (err) {
      setFbError(formatApiErrorMessage(err, "Unable to update feedback."));
    }
  };

  const handleDeleteFeedback = async (id: string) => {
    try {
      await feedbacksApi.remove(id);
      await loadMyFeedbacks();
    } catch (err) {
      setFbError(formatApiErrorMessage(err, "Unable to delete feedback."));
    }
  };

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: "orders", label: `Orders (${orders.length})` },
    { id: "profile", label: "Profile" },
    { id: "feedback", label: `Feedback (${myFeedbacks.length})` },
  ];

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap gap-2 border-b border-line" role="tablist">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "-mb-px border-b-2 px-4 py-3 text-xs font-medium uppercase tracking-[0.12em] transition-colors cursor-pointer",
              activeTab === tab.id
                ? "border-navy text-navy"
                : "border-transparent text-muted hover:text-graphite",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "orders" && (
        <div role="tabpanel">
          {ordersLoading ? (
            <LoadingState label="Loading your orders..." />
          ) : ordersError ? (
            <ErrorState description={ordersError} />
          ) : orders.length === 0 ? (
            <EmptyState
              title="No preorders yet"
              description="Preorders placed while signed in will appear here with live status updates."
              action={
                <Link href="/shop">
                  <Button size="sm">Browse collection</Button>
                </Link>
              }
            />
          ) : (
            <div className="flex flex-col divide-y divide-line border border-line bg-cloud">
              {orders.map((order) => {
                const expanded = expandedOrderId === order.id;
                return (
                  <div key={order.id} className="p-5 sm:p-6">
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                      <div className="flex flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-3">
                          <OrderStatusBadge status={order.status} />
                          <span className="text-xs text-muted">
                            {formatDate(order.created_at)}
                          </span>
                        </div>
                        <p className="mt-1 font-mono text-xs text-mushroom">{order.id}</p>
                        <p className="text-sm text-graphite">
                          Qty {order.quantity}
                          {order.selected_color ? ` · ${order.selected_color}` : ""}
                          {order.selected_size ? ` · ${order.selected_size}` : ""}
                        </p>
                      </div>

                      <div className="flex items-center gap-4">
                        <PriceDisplay amount={order.total_price} className="text-base" />
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedOrderId(expanded ? null : order.id)
                          }
                          className="text-xs font-medium uppercase tracking-[0.1em] text-navy underline underline-offset-4 cursor-pointer"
                        >
                          {expanded ? "Hide" : "Details"}
                        </button>
                      </div>
                    </div>

                    {expanded && (
                      <dl className="mt-5 grid gap-4 border-t border-line pt-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                          <dt className="text-[10px] uppercase tracking-[0.12em] text-mushroom">
                            Product
                          </dt>
                          <dd className="mt-1">
                            <Link
                              href={`/products/${order.product_id}`}
                              className="font-mono text-xs text-navy underline underline-offset-4"
                            >
                              View item
                            </Link>
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] uppercase tracking-[0.12em] text-mushroom">
                            Unit price snapshot
                          </dt>
                          <dd className="mt-1">
                            <PriceDisplay amount={order.unit_price} className="text-sm" />
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10px] uppercase tracking-[0.12em] text-mushroom">
                            Delivery address
                          </dt>
                          <dd className="mt-1 text-graphite">{order.delivery_address}</dd>
                        </div>
                        <div>
                          <dt className="text-[10px] uppercase tracking-[0.12em] text-mushroom">
                            Submitted
                          </dt>
                          <dd className="mt-1 text-graphite">
                            {formatDateTime(order.created_at)}
                          </dd>
                        </div>
                      </dl>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === "profile" && (
        <div role="tabpanel" className="max-w-xl border border-line bg-cloud p-6 sm:p-8">
          <form onSubmit={handleProfileSubmit} className="flex flex-col gap-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="First name"
                name="first_name"
                value={profile.first_name}
                onChange={(e) => setProfile((p) => ({ ...p, first_name: e.target.value }))}
                required
              />
              <Input
                label="Last name"
                name="last_name"
                value={profile.last_name}
                onChange={(e) => setProfile((p) => ({ ...p, last_name: e.target.value }))}
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Age"
                name="age"
                type="number"
                min={13}
                max={120}
                value={profile.age}
                onChange={(e) => setProfile((p) => ({ ...p, age: e.target.value }))}
                required
              />
              <Input
                label="Phone number"
                name="phone"
                type="tel"
                value={profile.phone}
                onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}
                required
              />
            </div>

            <Textarea
              label="Home address"
              name="home_address"
              rows={3}
              value={profile.home_address}
              onChange={(e) => setProfile((p) => ({ ...p, home_address: e.target.value }))}
              required
            />

            <p className="text-xs text-muted">
              Account role: <strong className="text-navy">{initialUser.role}</strong>
            </p>

            {profileError && <InlineAlert tone="error">{profileError}</InlineAlert>}
            {profileSuccess && <InlineAlert tone="success">{profileSuccess}</InlineAlert>}

            <div>
              <Button type="submit" loading={savingProfile}>
                Save changes
              </Button>
            </div>
          </form>
        </div>
      )}

      {activeTab === "feedback" && (
        <div role="tabpanel" className="flex flex-col gap-4">
          {fbLoading ? (
            <LoadingState label="Loading your feedback..." />
          ) : fbError ? (
            <ErrorState description={fbError} />
          ) : myFeedbacks.length === 0 ? (
            <EmptyState
              title="No feedback submitted yet"
              description="Feedback you leave while signed in can be edited or removed here."
              action={
                <Link href="/feedback">
                  <Button size="sm">Leave feedback</Button>
                </Link>
              }
            />
          ) : (
            <div className="flex flex-col divide-y divide-line border border-line bg-cloud">
              {myFeedbacks.map((item) => (
                <article key={item.id} className="p-5 sm:p-6">
                  {editingFbId === item.id ? (
                    <div className="flex flex-col gap-3">
                      <Textarea
                        label="Message"
                        name={`acc-fb-${item.id}`}
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                      />
                      <Select
                        label="Rating"
                        name={`acc-fb-rating-${item.id}`}
                        value={editRating}
                        onChange={(e) => setEditRating(e.target.value)}
                        options={[
                          { value: "", label: "No rating" },
                          { value: "5", label: "5" },
                          { value: "4", label: "4" },
                          { value: "3", label: "3" },
                          { value: "2", label: "2" },
                          { value: "1", label: "1" },
                        ]}
                      />
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => void handleSaveFeedback(item.id)}
                        >
                          Save
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setEditingFbId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          {item.rating !== null && (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-navy">
                              <Star className="h-3.5 w-3.5 fill-navy text-navy" />
                              {item.rating}/5
                            </span>
                          )}
                          {item.product_id && (
                            <Link
                              href={`/products/${item.product_id}`}
                              className="text-xs text-navy underline underline-offset-4"
                            >
                              Product link
                            </Link>
                          )}
                        </div>
                        <span className="text-xs text-muted">
                          {formatDate(item.created_at)}
                        </span>
                      </div>

                      <p className="mt-3 text-sm leading-relaxed text-graphite">
                        {item.content}
                      </p>

                      <div className="mt-4 flex gap-4 border-t border-line pt-3">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingFbId(item.id);
                            setEditContent(item.content);
                            setEditRating(item.rating ? String(item.rating) : "");
                          }}
                          className="inline-flex items-center gap-1 text-xs uppercase tracking-[0.08em] text-muted hover:text-navy cursor-pointer"
                        >
                          <Pencil className="h-3 w-3" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteFeedback(item.id)}
                          className="inline-flex items-center gap-1 text-xs uppercase tracking-[0.08em] text-danger/80 hover:text-danger cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" /> Delete
                        </button>
                      </div>
                    </>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
