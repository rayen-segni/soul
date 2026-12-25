import type { Metadata } from "next";
import { MessageSquareText } from "lucide-react";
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
    <div className="container-editorial py-10 sm:py-14">
      <header className="relative mb-10 overflow-hidden rounded-md bg-black px-6 py-8 text-cloud sm:mb-12 sm:px-10 sm:py-10">
        <MessageSquareText
          className="pointer-events-none absolute -right-3 -top-5 h-36 w-36 text-cloud/[0.06] sm:right-5 sm:top-1/2 sm:h-48 sm:w-48 sm:-translate-y-1/2"
          strokeWidth={1}
          aria-hidden="true"
        />
        <div className="relative max-w-2xl">
          <p className="inline-flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.18em] text-cloud/65 sm:text-[11px]">
            <span className="h-1.5 w-1.5 rounded-full bg-cloud/80" aria-hidden="true" />
            Community voices
          </p>
          <h1 className="mt-3 font-heading text-4xl font-medium leading-[1.05] tracking-[-0.04em] sm:text-5xl">
            Feedback
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-cloud/75 sm:text-base">
            Share your experience with Soul. Leave a note anonymously or while signed in;
            public entries never display personal details.
          </p>
        </div>
      </header>

      <FeedbackSection
        initialData={initialData}
        heading="All public entries"
        description="Thoughts and notes shared by our community."
      />
    </div>
  );
}
