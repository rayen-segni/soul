"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { AdminModal } from "@/features/admin/AdminModal";

interface DeleteConfirmationModalProps {
  open: boolean;
  itemLabel: string;
  isSubmitting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteConfirmationModal({
  open,
  itemLabel,
  isSubmitting,
  onCancel,
  onConfirm,
}: DeleteConfirmationModalProps) {
  return (
    <AdminModal
      open={open}
      title="Confirm deletion"
      titleId="admin-delete-confirmation-title"
      description="This action cannot be undone."
      isSubmitting={isSubmitting}
      onClose={onCancel}
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            disabled={isSubmitting}
            onClick={onCancel}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            loading={isSubmitting}
            onClick={onConfirm}
          >
            Delete permanently
          </Button>
        </>
      }
    >
      <div className="flex items-start gap-3 rounded-md border border-danger/20 bg-danger-bg p-4">
        <AlertTriangle
          className="mt-0.5 h-5 w-5 shrink-0 text-danger"
          aria-hidden="true"
        />
        <p className="text-sm leading-relaxed text-graphite">
          Are you sure you want to permanently delete <strong>{itemLabel}</strong>?
        </p>
      </div>
    </AdminModal>
  );
}
