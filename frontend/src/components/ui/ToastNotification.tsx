"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertCircle, CheckCircle2, X } from "lucide-react";
import { cn } from "@/lib/utils/format";

export interface ToastNotificationItem {
  id: number;
  tone: "error" | "success";
  message: string;
}

export function ToastNotification({
  notification,
  onDismiss,
}: {
  notification: ToastNotificationItem | null;
  onDismiss: (id: number) => void;
}) {
  const reduceMotion = useReducedMotion();
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!notification || paused) return;

    const timeout = window.setTimeout(
      () => onDismiss(notification.id),
      notification.tone === "error" ? 8000 : 5000,
    );
    return () => window.clearTimeout(timeout);
  }, [notification, onDismiss, paused]);

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[120] w-[calc(100vw-2rem)] max-w-sm sm:bottom-6 sm:right-6">
      <AnimatePresence>
        {notification && (
          <motion.div
            key={notification.id}
            role={notification.tone === "error" ? "alert" : "status"}
            aria-live={notification.tone === "error" ? "assertive" : "polite"}
            initial={{ opacity: 0, y: reduceMotion ? 0 : 12, x: reduceMotion ? 0 : 8 }}
            animate={{ opacity: 1, y: 0, x: 0 }}
            exit={{ opacity: 0, y: reduceMotion ? 0 : 8, x: reduceMotion ? 0 : 8 }}
            transition={{ duration: reduceMotion ? 0 : 0.18, ease: "easeOut" }}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocusCapture={() => setPaused(true)}
            onBlurCapture={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
            }}
            className={cn(
              "pointer-events-auto overflow-hidden rounded-md border border-line bg-cloud shadow-[0_12px_36px_rgba(0,0,0,0.16)]",
              notification.tone === "error" ? "border-l-4 border-l-danger" : "border-l-4 border-l-black",
            )}
          >
            <div className="flex items-start gap-3 p-4">
              <span
                className={cn(
                  "mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xs",
                  notification.tone === "error"
                    ? "bg-danger-bg text-danger"
                    : "bg-stone-light text-graphite",
                )}
              >
                {notification.tone === "error" ? (
                  <AlertCircle className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                )}
              </span>

              <div className="min-w-0 flex-1 pt-0.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                  {notification.tone === "error" ? "Action failed" : "Success"}
                </p>
                <p className="mt-1 break-words text-sm leading-relaxed text-graphite">
                  {notification.message}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onDismiss(notification.id)}
                aria-label="Dismiss notification"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xs text-muted transition-colors hover:bg-stone-light hover:text-graphite focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-graphite/30 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
