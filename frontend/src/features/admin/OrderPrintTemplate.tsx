import Image from "next/image";
import { siteConfig } from "@/config/site";
import { formatDate, formatPrice } from "@/lib/utils/format";
import type { OrderResponse, ProductResponse } from "@/types/api";

function OrderField({ label, value }: { label: string; value: string }) {
  return (
    <div className="order-sheet-field">
      <dt>{label}</dt>
      <dd>{value || "Not provided"}</dd>
    </div>
  );
}

export function OrderPrintTemplate({
  order,
  product,
}: {
  order: OrderResponse;
  product: ProductResponse | null;
}) {
  const orderDate = formatDate(order.created_at);
  const productName = product?.name || "Product details unavailable";
  const productReference = product?.reference || "Not available";

  return (
    <article
      id="order-print-document"
      className="order-sheet"
      aria-label={`Order details for order ${order.id}`}
    >
      <header className="order-sheet-header">
        <div className="order-sheet-brand">
          <Image
            src={siteConfig.logo.mark}
            alt=""
            width={64}
            height={64}
            unoptimized
            className="order-sheet-logo"
          />
          <span>SOUL</span>
        </div>
        <div className="order-sheet-heading">
          <p>ORDER DETAILS</p>
          <span>ORDER {order.id}</span>
          <span>{orderDate}</span>
        </div>
      </header>

      <section className="order-sheet-section" aria-labelledby="order-customer-heading">
        <h2 id="order-customer-heading">CUSTOMER</h2>
        <dl className="order-sheet-customer">
          <OrderField
            label="Name"
            value={`${order.customer_first_name} ${order.customer_last_name}`.trim()}
          />
          <OrderField label="Delivery number" value={order.delivery_number} />
          <div className="order-sheet-field order-sheet-address">
            <dt>Delivery address</dt>
            <dd>{order.delivery_address || "Not provided"}</dd>
          </div>
        </dl>
      </section>

      <section className="order-sheet-section" aria-labelledby="order-product-heading">
        <h2 id="order-product-heading">PRODUCT</h2>
        <div className="order-sheet-product">
          <div className="order-sheet-product-heading">
            <div>
              <h3>{productName}</h3>
              <p>REF. {productReference}</p>
            </div>
            <p className="order-sheet-product-quantity">QTY {order.quantity}</p>
          </div>
          <dl className="order-sheet-variants">
            <OrderField label="Color" value={order.selected_color || "Not selected"} />
            <OrderField label="Size" value={order.selected_size || "Not selected"} />
          </dl>
          <div className="order-sheet-unit-price">
            <span>Unit price</span>
            <span>{formatPrice(order.unit_price)}</span>
          </div>
        </div>
      </section>

      <section className="order-sheet-summary" aria-labelledby="order-summary-heading">
        <h2 id="order-summary-heading">ORDER SUMMARY</h2>
        <dl className="order-sheet-summary-fields">
          <OrderField label="Order ID" value={order.id} />
          <OrderField label="Order date" value={orderDate} />
          <OrderField label="Status" value={order.status} />
        </dl>
        <div className="order-sheet-total">
          <span>Total amount</span>
          <strong>{formatPrice(order.total_price)}</strong>
        </div>
      </section>

      <footer className="order-sheet-footer">{siteConfig.name} · Thank you</footer>
    </article>
  );
}
