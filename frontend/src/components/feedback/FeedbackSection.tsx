"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Star, Trash2 } from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";
import { feedbacksApi } from "@/lib/api/client";
import { formatApiErrorMessage } from "@/lib/api/errors";
import { feedbackSchema } from "@/lib/validation/schemas";
import { formatDate } from "@/lib/utils/format";
import { Button } from "@/components/ui/Button";
import { Select, Textarea } from "@/components/ui/Field";
import { Pagination } from "@/components/ui/Pagination";
import { EmptyState, ErrorState, InlineAlert, LoadingState } from "@/components/ui/States";
import type { FeedbackResponse, PaginatedResponse } from "@/types/api";

interface FeedbackSectionProps {
  productId?: string;
  initialData?: PaginatedResponse<FeedbackResponse> | null;
  heading?: string;
  description?: string;
}

const RATING_OPTIONS = [
  { value: "", label: "No rating" },
  { value: "5", label: "5 — Excellent" },
  { value: "4", label: "4 — Good" },
  { value: "3", label: "3 — Satisfactory" },
  { value: "2", label: "2 — Fair" },
  { value: "1", label: "1 — Poor" },
];

export function FeedbackSection({
  productId,
  initialData = null,
  heading = "Feedback",
  description,
}: FeedbackSectionProps) {
  const { user } = useAuth();
  const [data, setData] = useState<PaginatedResponse<FeedbackResponse> | null>(initialData);
  const [loading, setLoading] = useState(!initialData);
  const [error, setError] = useState<string | null>(null);
  const [ratingFilter, setRatingFilter] = useState("");
  const [page, setPage] = useState(initialData?.page ?? 1);

  // Submission state
  const [content, setContent] = useState("");
  const [rating, setRating] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  // Editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [editRating, setEditRating] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const loadFeedbacks = useCallback(
    async (targetPage: number, targetRating: string) => {
      setLoading(true);
      setError(null);
      try {
        const res = await feedbacksApi.list({
          product_id: productId,
          rating: targetRating ? Number(targetRating) : undefined,
          page: targetPage,
          page_size: 10,
        });
        setData(res);
        setPage(res.page);
      } catch (err) {
        setError(formatApiErrorMessage(err, "Unable to load feedback."));
      } finally {
        setLoading(false);
      }
    },
    [productId],
  );

  useEffect(() => {
    if (!initialData) {
      void loadFeedbacks(1, ratingFilter);
    }
  }, [initialData, loadFeedbacks, ratingFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    const parsed = feedbackSchema.safeParse({ content, rating, product_id: productId });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Please review your feedback input.");
      return;
    }

    setSubmitting(true);
    try {
      await feedbacksApi.create({
        product_id: productId ?? null,
        content: parsed.data.content,
        rating: parsed.data.rating ? Number(parsed.data.rating) : null,
      });
      setContent("");
      setRating("");
      setFormSuccess(
        user
          ? "Feedback submitted under your account."
          : "Anonymous feedback submitted.",
      );
      await loadFeedbacks(1, ratingFilter);
    } catch (err) {
      setFormError(formatApiErrorMessage(err, "Unable to submit feedback."));
    } finally {
      setSubmitting(false);
    }
  };

  const canManage = (item: FeedbackResponse) =>
    Boolean(user && (user.role === "ADMIN" || (item.user_id && item.user_id === user.id)));

  const startEdit = (item: FeedbackResponse) => {
    setEditingId(item.id);
    setEditContent(item.content);
    setEditRating(item.rating ? String(item.rating) : "");
  };

  const handleSaveEdit = async (feedbackId: string) => {
    const parsed = feedbackSchema.safeParse({ content: editContent, rating: editRating });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid feedback update.");
      return;
    }
    setSavingEdit(true);
    try {
      await feedbacksApi.update(feedbackId, {
        content: parsed.data.content,
        rating: parsed.data.rating ? Number(parsed.data.rating) : null,
      });
      setEditingId(null);
      await loadFeedbacks(page, ratingFilter);
    } catch (err) {
      setError(formatApiErrorMessage(err, "Unable to update feedback."));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (feedbackId: string) => {
    try {
      await feedbacksApi.remove(feedbackId);
      await loadFeedbacks(page, ratingFilter);
    } catch (err) {
      setError(formatApiErrorMessage(err, "Unable to delete feedback."));
    }
  };

  return (
    <section aria-labelledby="feedback-heading" className="flex flex-col gap-8">
      <div className="flex flex-col justify-between gap-4 border-b border-line pb-5 sm:flex-row sm:items-end">
        <div>
          <h2 id="feedback-heading" className="font-heading text-2xl font-medium text-navy">
            {heading}
          </h2>
          {description && <p className="mt-1.5 text-sm text-muted">{description}</p>}
        </div>

        <div className="w-full sm:w-48">
          <Select
            label="Filter by rating"
            name="rating_filter"
            value={ratingFilter}
            onChange={(e) => {
              const next = e.target.value;
              setRatingFilter(next);
              void loadFeedbacks(1, next);
            }}
            options={[
              { value: "", label: "All ratings" },
              { value: "5", label: "5 stars" },
              { value: "4", label: "4 stars" },
              { value: "3", label: "3 stars" },
              { value: "2", label: "2 stars" },
              { value: "1", label: "1 star" },
            ]}
          />
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-4 border border-line bg-cloud p-6"
            noValidate
          >
            <div>
              <h3 className="font-heading text-base font-medium text-navy">Leave feedback</h3>
              <p className="mt-1 text-xs text-muted">
                {user
                  ? `Posting as signed-in customer (${user.first_name}).`
                  : "You are not signed in. Feedback will be posted anonymously."}
              </p>
            </div>

            <Textarea
              label="Message"
              name="feedback_content"
              placeholder="Share observations on fit, finish, or ordering experience."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              required
            />

            <Select
              label="Rating (optional)"
              name="feedback_rating"
              value={rating}
              onChange={(e) => setRating(e.target.value)}
              options={RATING_OPTIONS}
            />

            {formError && <InlineAlert tone="error">{formError}</InlineAlert>}
            {formSuccess && <InlineAlert tone="success">{formSuccess}</InlineAlert>}

            <Button type="submit" variant="primary" loading={submitting}>
              Submit feedback
            </Button>
          </form>
        </div>

        <div className="flex flex-col gap-4 lg:col-span-7">
          {loading ? (
            <LoadingState label="Loading feedback..." />
          ) : error ? (
            <ErrorState description={error} />
          ) : !data || data.items.length === 0 ? (
            <EmptyState
              title="No feedback yet"
              description="Submitted notes and product feedback will appear here."
            />
          ) : (
            <>
              <div className="flex flex-col divide-y divide-line border border-line bg-cloud">
                {data.items.map((item) => (
                  <article key={item.id} className="p-5 sm:p-6">
                    {editingId === item.id ? (
                      <div className="flex flex-col gap-3">
                        <Textarea
                          label="Edit message"
                          name={`edit-${item.id}`}
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          rows={3}
                        />
                        <Select
                          label="Rating"
                          name={`edit-rating-${item.id}`}
                          value={editRating}
                          onChange={(e) => setEditRating(e.target.value)}
                          options={RATING_OPTIONS}
                        />
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            loading={savingEdit}
                            onClick={() => void handleSaveEdit(item.id)}
                          >
                            Save
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setEditingId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-3">
                            <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-mushroom">
                              {item.is_anonymous ? "Anonymous" : "Customer"}
                            </span>
                            {item.rating !== null && (
                              <span
                                className="inline-flex items-center gap-1 text-xs font-medium text-navy"
                                aria-label={`Rated ${item.rating} out of 5`}
                              >
                                <Star
                                  className="h-3.5 w-3.5 fill-navy text-navy"
                                  aria-hidden="true"
                                />
                                {item.rating}/5
                              </span>
                            )}
                          </div>
                          <time
                            dateTime={item.created_at}
                            className="text-xs text-muted"
                          >
                            {formatDate(item.created_at)}
                          </time>
                        </div>

                        <p className="mt-3 text-sm leading-relaxed text-graphite">
                          {item.content}
                        </p>

                        {canManage(item) && (
                          <div className="mt-4 flex items-center gap-4 border-t border-line pt-3">
                            <button
                              type="button"
                              onClick={() => startEdit(item)}
                              className="inline-flex items-center gap-1 text-xs uppercase tracking-[0.08em] text-muted hover:text-navy cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" aria-hidden="true" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDelete(item.id)}
                              className="inline-flex items-center gap-1 text-xs uppercase tracking-[0.08em] text-danger/80 hover:text-danger cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                              Delete
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </article>
                ))}
              </div>

              <Pagination
                page={data.page}
                totalPages={data.pages}
                onPageChange={(nextPage) => void loadFeedbacks(nextPage, ratingFilter)}
              />
            </>
          )}
        </div>
      </div>
    </section>
  );
}
