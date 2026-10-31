import { useEffect, useState } from "react";
import { Printer, X, Loader2 } from "lucide-react";
import { getOrderItems } from "../api/adminService";
import { formatPrice } from "../../../utils/price";

/**
 * Printable order receipt (sales slip).
 *
 * Opens over the admin panel with the full slip — order number, dates,
 * payment + fulfilment state, customer/contact block, ship-to address,
 * every line item and the money breakdown — and prints it as a clean
 * receipt via window.print() (the print dialog also offers "Save as PDF").
 * The print styling lives in admin-theme.css under @media print and only
 * shows #zs-receipt-paper, so the admin UI never bleeds onto the paper.
 */

const PAYMENT_LABEL = { cod: "Cash on delivery", jazzcash: "JazzCash", easypaisa: "Easypaisa" };
const PAYMENT_STATE_LABEL = { paid: "Paid", pending: "Pending", failed: "Failed", submitted: "Submitted", partially_refunded: "Partially refunded" };
const STATUS_LABEL = { pending: "Unconfirmed", processing: "Unfulfilled", shipped: "In transit", delivered: "Delivered", cancelled: "Cancelled", refunded: "Refunded" };

// shipping_address may come back as an object or as a JSON string.
const parseAddress = (raw) => {
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : { line1: raw };
    } catch {
      return { line1: raw };
    }
  }
  return typeof raw === "object" ? raw : {};
};

const pick = (...values) => values.find((v) => v != null && String(v).trim() !== "");

const Dashed = ({ className = "" }) => <hr className={"border-0 border-t border-dashed border-[#17140F]/30 " + className} />;

const Line = ({ label, value, strong = false }) => (
  <div className="flex items-baseline justify-between gap-4 py-[3px] text-[13px]">
    <span className="shrink-0 text-[#17140F]/60">{label}</span>
    <span className={"min-w-0 break-words text-right tabular-nums " + (strong ? "font-bold" : "font-medium")}>{value}</span>
  </div>
);

const SectionTitle = ({ children }) => (
  <p className="mb-1.5 mt-4 text-[10px] font-bold uppercase tracking-[0.2em] text-[#17140F]/55">{children}</p>
);

export const OrderReceipt = ({ order, onClose }) => {
  const [items, setItems] = useState([]);
  const [loadedFor, setLoadedFor] = useState(null);

  useEffect(() => {
    if (!order?.id) return undefined;
    let alive = true;
    getOrderItems(order.id)
      .then((rows) => {
        if (!alive) return;
        setItems(rows || []);
        setLoadedFor(order.id);
      })
      .catch(() => {
        if (!alive) return;
        setItems([]);
        setLoadedFor(order.id);
      });
    return () => { alive = false; };
  }, [order?.id]);

  // True until the items for the currently shown order have arrived.
  const loading = Boolean(order?.id) && loadedFor !== order.id;

  useEffect(() => {
    if (!order) return undefined;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [order, onClose]);

  if (!order) return null;

  const addr = parseAddress(order.shipping_address ?? order.address);
  const contactName =
    pick(addr.fullName, addr.full_name, addr.name) ||
    [order.first_name, order.last_name].filter(Boolean).join(" ") ||
    "Guest customer";
  const phone = pick(order.phone, addr.phone, addr.phoneNumber, addr.phone_number);
  const email = pick(order.email, order.customer_email, addr.email);
  const addressLines = [
    pick(addr.line1, addr.street, addr.address),
    pick(addr.line2),
    [addr.city, addr.state].filter(Boolean).join(", "),
    [pick(addr.postalCode, addr.postal_code), addr.country].filter(Boolean).join(" "),
  ].filter(Boolean);

  const placed = order.placed_at || order.created_at;
  const placedLabel = placed && !Number.isNaN(new Date(placed).getTime()) ? new Date(placed).toLocaleString() : "—";

  const itemsSubtotal = items.reduce((sum, it) => sum + Number(it.price || 0) * Number(it.qty || 0), 0);
  const subtotal = order.subtotal != null && order.subtotal !== "" ? Number(order.subtotal) : itemsSubtotal;
  const shipping = order.shipping_cost != null && order.shipping_cost !== "" ? Number(order.shipping_cost) : null;
  const tax = Number(order.tax_amount || 0);
  const discount = Number(order.discount_amount || 0);

  return (
    <div
      className="fixed inset-0 z-[120] overflow-y-auto bg-zs-charcoal/55 p-4 backdrop-blur-[2px]"
      role="presentation"
      onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}
    >
      <div className="mx-auto w-full max-w-[760px]">
        {/* Screen-only toolbar — removed from the printout by .zs-no-print. */}
        <div className="zs-no-print mb-3 flex items-center justify-between gap-3 rounded-2xl border border-zs-beigeLine bg-[var(--zs-white)] px-4 py-3 shadow-zs">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-zs-charcoal">Receipt — order #{order.id}</p>
            <p className="text-xs text-zs-charcoal/55">Print it or save it as a PDF from the print dialog.</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-xl bg-zs-gold px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zs-gold/90"
            >
              <Printer size={15} strokeWidth={2} /> Print / PDF
            </button>
            <button
              type="button"
              aria-label="Close receipt"
              onClick={onClose}
              className="rounded-full p-2 text-zs-charcoal/50 hover:bg-zs-beige hover:text-zs-charcoal"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* The paper — this is exactly what gets printed. */}
        <div id="zs-receipt-paper" className="rounded-2xl border border-[#E7E3D9] bg-[#FFFFFF] px-6 py-7 text-[#17140F] shadow-zs">
          <header className="text-center">
            <p className="zs-display text-xl font-extrabold tracking-[0.35em]">ZeeScents</p>
            <p className="mt-1 text-[10px] uppercase tracking-[0.25em] opacity-60">Fine Fragrance &amp; Attars</p>
          </header>

          <div className="my-3">
            <Dashed />
            <p className="py-1.5 text-center text-xs font-bold tracking-[0.3em]">SALES RECEIPT</p>
            <Dashed />
          </div>

          <Line label="Receipt no." value={`ZS-${order.id}`} />
          <Line label="Order no." value={`#${order.id}`} />
          <Line label="Placed on" value={placedLabel} />
          <Line label="Payment method" value={PAYMENT_LABEL[String(order.payment_method || "cod").toLowerCase()] || order.payment_method || "—"} />
          {order.payment_status ? (
            <Line label="Payment status" value={PAYMENT_STATE_LABEL[order.payment_status] || order.payment_status} />
          ) : null}
          <Line label="Fulfilment" value={STATUS_LABEL[order.status] || order.status || "—"} />
          {order.tracking ? <Line label="Tracking" value={order.tracking} /> : null}

          <Dashed className="my-3" />

          <SectionTitle>Customer</SectionTitle>
          <p className="text-sm font-semibold">{contactName}</p>
          {phone ? <p className="text-[13px] opacity-70">{phone}</p> : null}
          {email ? <p className="break-all text-[13px] opacity-70">{email}</p> : null}

          <SectionTitle>Ship to</SectionTitle>
          {addressLines.length ? (
            addressLines.map((line, i) => <p key={i} className="text-[13px] leading-relaxed opacity-70">{line}</p>)
          ) : (
            <p className="text-[13px] italic opacity-50">Not provided</p>
          )}

          <Dashed className="my-3" />

          <SectionTitle>Items</SectionTitle>
          {loading ? (
            <div className="flex items-center gap-2 py-3 text-[13px] opacity-60">
              <Loader2 size={14} className="animate-spin" /> Loading items…
            </div>
          ) : items.length ? (
            <div className="divide-y divide-dashed divide-[#17140F]/15">
              {items.map((it) => (
                <div key={it.id} className="py-2">
                  <div className="flex items-start justify-between gap-3 text-[13px] font-medium">
                    <span className="min-w-0">{it.name}</span>
                    <span className="shrink-0 tabular-nums">{formatPrice(Number(it.price || 0) * Number(it.qty || 0))}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] opacity-55">
                    {it.qty} × {formatPrice(it.price)}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[13px] opacity-55">{order.items ?? 0} item{(order.items ?? 0) === 1 ? "" : "s"}</p>
          )}

          <Dashed className="my-3" />

          <Line label="Subtotal" value={formatPrice(subtotal)} />
          {shipping !== null ? <Line label="Shipping" value={formatPrice(shipping)} /> : null}
          {tax > 0 ? <Line label="Tax" value={formatPrice(tax)} /> : null}
          {discount > 0 ? (
            <Line label={`Discount${order.promo_code ? ` (${order.promo_code})` : ""}`} value={`− ${formatPrice(discount)}`} />
          ) : null}

          <Dashed className="my-3" />

          <div className="flex items-baseline justify-between gap-4">
            <span className="text-sm font-bold uppercase tracking-wide">Total</span>
            <span className="zs-display text-xl font-extrabold tabular-nums">{formatPrice(order.total_amount)}</span>
          </div>
          <div className="mt-1 text-right text-[11px] opacity-55">
            {order.items ?? items.length} item{(order.items ?? items.length) === 1 ? "" : "s"}
          </div>

          <Dashed className="my-3" />

          <footer className="pt-1 text-center">
            <p className="text-[12px] font-semibold">Thank you for shopping with ZeeScents!</p>
            <p className="mt-1 text-[11px] opacity-60">Please keep this receipt for returns &amp; exchanges.</p>
            <p className="mt-3 text-[10px] opacity-45">Printed {new Date().toLocaleString()}</p>

            <div className="mt-6 flex items-end justify-between gap-6 text-[9px] uppercase tracking-[0.18em] opacity-50">
              <span className="flex-1 text-center">Customer signature</span>
              <span className="flex-1 text-center">Received by</span>
            </div>
            <div className="mt-1 flex items-end justify-between gap-6">
              <span className="flex-1 border-t border-dashed border-[#17140F]/40" />
              <span className="flex-1 border-t border-dashed border-[#17140F]/40" />
            </div>
          </footer>
        </div>

        <p className="zs-no-print mt-3 pb-4 text-center text-xs text-white/70">
          Press Esc to close · the print dialog offers a "Save as PDF" option
        </p>
      </div>
    </div>
  );
};
