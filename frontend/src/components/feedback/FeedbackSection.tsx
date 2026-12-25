"use client";

import { useCallback, useEffect, useState } from "react";
import { MessageSquareText, Pencil, Star, Trash2, UserRound } from "lucide-react";
import { useAuth } from "@/features/auth/AuthContext";
import { feedbacksApi } from "@/lib/api/client";
import { formatApiErrorMessage } from "@/lib/api/errors";
import { feedbackSchema } from "@/lib/validation/schemas";
import { cn, formatDate } from "@/lib/utils/format";
import { Button } from "@/components/ui/Button";
import { CustomSelect } from "@/components/ui/CustomSelect";
import { Textarea } from "@/components/ui/Field";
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
    <section aria-labelledby="feedback-heading" className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 border-b border-line pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
            Community
          </p>
          <h2 id="feedback-heading" className="mt-1 font-heading text-2xl font-medium text-graphite">
            {heading}
          </h2>
          {description && <p className="mt-1.5 text-sm text-muted">{description}</p>}
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-52">
          <CustomSelect
            id="feedback-rating-filter"
            label="Filter by rating"
            value={ratingFilter}
            onValueChange={(next) => {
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
          <p className="text-right text-xs text-muted" aria-live="polite">
            {data?.total ?? 0} {(data?.total ?? 0) === 1 ? "entry" : "entries"}
          </p>
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-5">
          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-5 rounded-md border border-line bg-cloud p-5 shadow-[0_4px_18px_rgba(0,0,0,0.04)] sm:p-6"
            noValidate
          >
            <div className="flex items-start gap-3 border-b border-line pb-4">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xs bg-black text-cloud">
                <MessageSquareText className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-heading text-lg font-medium text-graphite">
                  Leave feedback
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  {user
                    ? `Posting as signed-in customer (${user.first_name}).`
                    : "You are not signed in. Feedback will be posted anonymously."}
                </p>
              </div>
            </div>

            <Textarea
              label="Message"
              name="feedback_content"
              placeholder="Share observations on fit, finish, or ordering experience."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              required
            />

            <CustomSelect
              id="feedback-rating"
              label="Rating (optional)"
              value={rating}
              onValueChange={setRating}
              options={RATING_OPTIONS}
            />

            {formError && <InlineAlert tone="error">{formError}</InlineAlert>}
            {formSuccess && <InlineAlert tone="success">{formSuccess}</InlineAlert>}

            <Button type="submit" variant="primary" loading={submitting} fullWidth>
              Submit feedback
            </Button>
          </form>
        </div>

        <div className="flex flex-col gap-4 lg:col-span-7">
          {loading ? (
            <LoadingState label="Loading feedback..." className="rounded-md" />
          ) : error ? (
            <ErrorState description={error} className="rounded-md" />
          ) : !data || data.items.length === 0 ? (
            <EmptyState
              title="No feedback yet"
              description="Submitted notes and product feedback will appear here."
              tone="neutral"
              className="rounded-md"
            />
          ) : (
            <>
              <div className="flex flex-col gap-3">
                {data.items.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-md border border-line bg-cloud p-5 shadow-[0_2px_12px_rgba(0,0,0,0.035)] transition-shadow duration-200 hover:shadow-[0_5px_18px_rgba(0,0,0,0.07)] sm:p-6"
                  >
                    {editingId === item.id ? (
                      <div className="flex flex-col gap-3">
                        <Textarea
                          label="Edit message"
                          name={`edit-${item.id}`}
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          rows={3}
                        />
                        <CustomSelect
                          id={`edit-feedback-rating-${item.id}`}
                          label="Rating"
                          value={editRating}
                          onValueChange={setEditRating}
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
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-stone-light text-graphite">
                              <UserRound className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <span className="text-xs font-semibold uppercase tracking-[0.1em] text-graphite">
                              {item.is_anonymous ? "Anonymous" : "Soul customer"}
                            </span>
                            {item.rating !== null && item.rating > 0 && (
                              <span
                                className="inline-flex items-center gap-1 rounded-full border border-line bg-stone-light/70 px-2 py-1"
                                aria-label={`Rated ${item.rating} out of 5`}
                              >
                                <span
                                  className="inline-flex items-center gap-0.5"
                                  aria-hidden="true"
                                >
                                  {Array.from({ length: 5 }, (_, index) => (
                                    <Star
                                      key={index}
                                      className={cn(
                                        "h-3 w-3",
                                        index < (item.rating ?? 0)
                                          ? "fill-black text-black"
                                          : "text-line-strong",
                                      )}
                                    />
                                  ))}
                                </span>
                                <span className="text-[10px] font-semibold tabular-nums text-graphite">
                                  {item.rating}/5
                                </span>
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

                        <p className="mt-4 whitespace-pre-wrap text-sm leading-[1.75] text-graphite">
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
