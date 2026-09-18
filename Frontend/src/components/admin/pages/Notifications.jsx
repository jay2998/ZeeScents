import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, PackageX, Clock, CreditCard, BellOff } from "lucide-react";
import { PageHeader } from "../components/ui/PageHeader";
import { EmptyState } from "../components/ui/EmptyState";
import { useAdminResource } from "../hooks/useAdminResource";
import { getProducts, getOrders, getPayments } from "../api/adminService";
import { formatPrice } from "../../../utils/price";

// Notifications aren't a standalone backend resource yet — this page composes
// them from data the admin already fetches elsewhere (stock levels, order
// status, payment status), so there's nothing new to wire up server-side.
const loadNotifications = async () => {
  const [products, orders, payments] = await Promise.all([getProducts(), getOrders(), getPayments()]);

  const notifications = [];

  products
    .filter((p) => p.status === "out_of_stock" || p.status === "low_stock")
    .forEach((p) => {
      const outOfStock = p.status === "out_of_stock";
      notifications.push({
        id: `product-${p.id}`,
        icon: outOfStock ? PackageX : AlertTriangle,
        tone: outOfStock ? "danger" : "warning",
        title: outOfStock ? "Out of stock" : "Running low on stock",
        description: `${p.name} — ${outOfStock ? "0 units left" : `only ${p.stock} unit${p.stock === 1 ? "" : "s"} left`}.`,
        to: "products",
        sortKey: outOfStock ? 0 : 1,
      });
    });

  orders
    .filter((o) => o.status === "pending")
    .forEach((o) => {
      notifications.push({
        id: `order-${o.id}`,
        icon: Clock,
        tone: "info",
        title: `Order #${o.id} awaiting action`,
        description: `${o.email || "Guest"} · ${formatPrice(o.total_amount)} · placed ${new Date(o.placed_at).toLocaleDateString()}.`,
        to: "orders",
        sortKey: 2,
      });
    });

  payments
    .filter((p) => p.status === "submitted")
    .forEach((p) => {
      notifications.push({
        id: `payment-${p.id}`,
        icon: CreditCard,
        tone: "info",
        title: `Payment #${p.id} needs verification`,
        description: `${p.email || "Customer"} sent ${formatPrice(p.amount)} via ${p.method}.`,
        to: "payments",
        sortKey: 2,
      });
    });

  return notifications.sort((a, b) => a.sortKey - b.sortKey);
};

const TONE_STYLES = {
  danger: "bg-red-50 text-red-600",
  warning: "bg-amber-50 text-amber-600",
  info: "bg-sky-50 text-sky-600",
};

export const Notifications = () => {
  const { data: notifications, loading, error, reload } = useAdminResource(useCallback(loadNotifications, []), []);
  const navigate = useNavigate();

  return (
    <div>
      <PageHeader title="Notifications" description="Everything that needs your attention right now, in one place." />

      {loading ? (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-zs-beige" />)}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          <p className="font-medium">Couldn't load notifications</p>
          <p className="mt-1 text-red-700/80">{error}</p>
          <button onClick={reload} className="mt-3 rounded-lg border border-red-300 px-3 py-1.5 text-xs font-medium hover:bg-red-100">Try again</button>
        </div>
      ) : notifications.length === 0 ? (
        <EmptyState icon={BellOff} title="You're all caught up" description="No low stock alerts, pending orders, or payments waiting on you." />
      ) : (
        <div className="divide-y divide-zs-beigeLine overflow-hidden rounded-2xl border border-zs-beigeLine bg-white">
          {notifications.map((n) => (
            <button
              key={n.id}
              onClick={() => navigate(n.to)}
              className="flex w-full items-start gap-3.5 p-4 text-left transition-colors hover:bg-zs-beige/30 sm:p-5"
            >
              <span className={"mt-0.5 shrink-0 rounded-full p-2 " + TONE_STYLES[n.tone]}>
                <n.icon size={16} strokeWidth={1.75} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-zs-charcoal">{n.title}</p>
                <p className="mt-0.5 truncate text-xs text-zs-charcoal/60">{n.description}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
