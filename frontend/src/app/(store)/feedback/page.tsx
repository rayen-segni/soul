import type { Metadata } from "next";
import { fetchPublicFeedbacks } from "@/lib/api/server-client";
import { FeedbackSection } from "@/components/feedback/FeedbackSection";

export const metadata: Metadata = {
  title: "Feedback",
  description:
    "Read public customer feedback or leave an anonymous or authenticated note for Soul.",
  alternates: { canonical: "/feedback" },
};

export const dynamic = "force-dynamic";

export default async function FeedbackPage() {
  let initialData = null;
  try {
    initialData = await fetchPublicFeedbacks({ page: 1, page_size: 10 }, 30);
  } catch {
    // FeedbackSection handles client-side error/retry display
  }

  return (
    <div className="container-editorial py-12 sm:py-16">
      <div className="mb-10 border-b border-line pb-6">
        <p className="text-[11px] uppercase tracking-[0.16em] text-mushroom">Community</p>
        <h1 className="mt-1.5 font-heading text-3xl font-medium text-navy sm:text-4xl">
          Feedback
        </h1>
        <p className="mt-2 max-w-xl text-sm text-muted">
          Submit general feedback anonymously or while signed in. No personal details are
          exposed on public entries.
        </p>
      </div>

      <FeedbackSection
        initialData={initialData}
        heading="All public entries"
        description="Filter by rating or post a new message."
      />
    </div>
  );
}
