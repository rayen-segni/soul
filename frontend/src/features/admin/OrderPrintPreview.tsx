"use client";

import { useCallback } from "react";
import { FileDown, Printer } from "lucide-react";
import { AdminModal } from "@/features/admin/AdminModal";
import { OrderPrintTemplate } from "@/features/admin/OrderPrintTemplate";
import { Button } from "@/components/ui/Button";
import type { OrderResponse, ProductResponse } from "@/types/api";

interface OrderPrintPreviewProps {
  order: OrderResponse | null;
  product: ProductResponse | null;
  onClose: () => void;
}

export function OrderPrintPreview({
  order,
  product,
  onClose,
}: OrderPrintPreviewProps) {
  const printOrder = useCallback(() => {
    if (!order) return;
    const originalTitle = document.title;
    const safeOrderId = order.id.replace(/[^a-zA-Z0-9_-]/g, "-");
    document.title = `SOUL-ORDER-${safeOrderId}.pdf`;
    window.addEventListener(
      "afterprint",
      () => {
        document.title = originalTitle;
      },
      { once: true },
    );
    window.print();
  }, [order]);

  return (
    <AdminModal
      open={Boolean(order)}
      id="order-print-preview"
      contentId="order-print-preview-dialog"
      title="Print order"
      titleId="order-print-preview-title"
      description="Review the A5 packing sheet. Download PDF opens your browser's print dialog; choose Save as PDF."
      isSubmitting={false}
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose}>
            Close
          </Button>
          <Button type="button" variant="secondary" onClick={printOrder}>
            <Printer className="h-4 w-4" aria-hidden="true" />
            Print
          </Button>
          <Button type="button" onClick={printOrder}>
            <FileDown className="h-4 w-4" aria-hidden="true" />
            Download PDF
          </Button>
        </>
      }
    >
      {order && (
        <div className="order-print-preview-canvas">
          <OrderPrintTemplate order={order} product={product} />
        </div>
      )}
    </AdminModal>
  );
}
