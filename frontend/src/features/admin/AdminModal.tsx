"use client";

import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";

interface AdminModalProps {
  open: boolean;
  id?: string;
  contentId?: string;
  title: string;
  titleId: string;
  description?: string;
  isSubmitting: boolean;
  onClose: () => void;
  footer: ReactNode;
  children: ReactNode;
}

export function AdminModal({
  open,
  id,
  contentId,
  title,
  titleId,
  description,
  isSubmitting,
  onClose,
  footer,
  children,
}: AdminModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement;
    document.body.style.overflow = "hidden";
    const focusFrame = window.requestAnimationFrame(() => closeButtonRef.current?.focus());

    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.body.style.overflow = previousOverflow;
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    };
  }, [open]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      if (!isSubmitting) onClose();
      return;
    }
    if (event.key !== "Tab") return;

    const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
      'button:not([disabled]):not([tabindex="-1"]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
    );
    if (!focusable?.length) {
      event.preventDefault();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!first || !last) {
      event.preventDefault();
      return;
    }
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key={titleId}
          id={id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.18 }}
          className="fixed inset-0 z-[70] flex items-end justify-center bg-navy/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-5"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isSubmitting) onClose();
          }}
        >
          <motion.div
            ref={dialogRef}
            id={contentId}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={description ? `${titleId}-description` : undefined}
            tabIndex={-1}
            onKeyDown={handleKeyDown}
            initial={{ opacity: 0, y: reduceMotion ? 0 : 16, scale: reduceMotion ? 1 : 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: reduceMotion ? 0 : 10, scale: reduceMotion ? 1 : 0.99 }}
            transition={{ duration: reduceMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-xl border border-line bg-cloud text-graphite shadow-[0_24px_80px_rgba(15,25,33,0.24)] sm:max-w-3xl sm:rounded-xl"
          >
            <header className="flex shrink-0 items-start justify-between gap-5 border-b border-line px-5 py-4 sm:px-7 sm:py-5">
              <div>
                <h2 id={titleId} className="font-heading text-xl font-medium text-graphite sm:text-2xl">
                  {title}
                </h2>
                {description && (
                  <p id={`${titleId}-description`} className="mt-1 text-sm text-muted">
                    {description}
                  </p>
                )}
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                aria-label={`Close ${title.toLowerCase()} dialog`}
                disabled={isSubmitting}
                onClick={onClose}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xs border border-line-strong text-graphite transition-colors hover:bg-stone-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy/25 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
              {children}
            </div>

            <footer className="flex shrink-0 flex-col-reverse gap-2 border-t border-line bg-cloud px-5 py-4 sm:flex-row sm:justify-end sm:px-7">
              {footer}
            </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
