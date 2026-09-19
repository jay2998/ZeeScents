import { useEffect, useMemo, useState } from "react";
import { X, User } from "lucide-react";
import { PageHeader } from "../components/ui/PageHeader";
import { DataTable } from "../components/ui/DataTable";
import { StatusBadge } from "../components/ui/StatusBadge";
import { SearchInput } from "../components/ui/SearchInput";
import { FilterSelect } from "../components/ui/FilterSelect";
import { Select } from "../components/ui/FormField";
import { useAdminResource } from "../hooks/useAdminResource";
import { useToast } from "../components/ui/Toast";
import { getOrders, getOrderItems, updateOrderStatus } from "../api/adminService";
import { formatPrice } from "../../../utils/price";
import { resolveImg } from "../../../utils/resolveImg";

const STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "pending", label: "Pending" },
  { value: "processing", label: "Processing" },
  { value: "shipped", label: "Shipped" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
];

export const Orders = () => {
  const { data: orders, loading, error, reload, setData } = useAdminResource(getOrders, []);
  const { push } = useToast();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [selected, setSelected] = useState(null);
  const [items, setItems] = useState([]);
  const [itemsLoading, setItemsLoading] = useState(false);

  const filtered = useMemo(() => {
    return (orders || []).filter((o) => {
      const matchesQuery = !query || String(o.id).includes(query) || o.email?.toLowerCase().includes(query.toLowerCase());
      const matchesStatus = status === "all" || o.status === status;
      return matchesQuery && matchesStatus;
    });
  }, [orders, query, status]);

  const totalAmount = useMemo(() => filtered.reduce((sum, o) => sum + Number(o.total_amount || 0), 0), [filtered]);

  useEffect(() => {
    if (!selected) return;
    setItemsLoading(true);
    getOrderItems(selected.id).then(setItems).finally(() => setItemsLoading(false));
  }, [selected]);

  const changeStatus = async (newStatus) => {
    try {
      await updateOrderStatus(selected.id, newStatus);
      setData((prev) => prev.map((o) => (o.id === selected.id ? { ...o, status: newStatus } : o)));
      setSelected((s) => ({ ...s, status: newStatus }));
      push(`Order #${selected.id} marked ${newStatus}.`, "success");
    } catch (err) {
      // e.g. "A cancelled order can't be moved to processing."
      push(err?.response?.data?.message || "Couldn't update order status.", "error");
    }
  };

  const getInitials = (first, last, email) => {
    if (first && last) return `${first[0]}${last[0]}`.toUpperCase();
    if (email) return email.substring(0, 2).toUpperCase();
    return "?";
  };

  return (
    <div>
      <PageHeader title="Orders" description="Track and fulfil customer orders across all payment methods." />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchInput value={query} onChange={setQuery} placeholder="Search by order # or email…" label="Search orders" />
        <FilterSelect label="Filter by status" value={status} onChange={setStatus} options={STATUS_OPTIONS} />
      </div>

      <DataTable
        loading={loading}
        error={error}
        onRetry={reload}
        emptyTitle="No orders match your filters"
        rows={filtered}
        onRowClick={setSelected}
        columns={[
          { key: "id", label: "Order", render: (o) => <span className="font-medium">#{o.id}</span> },
          { key: "customer", label: "Customer", render: (o) => (
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zs-gold/20 text-[10px] font-bold text-zs-gold">
                {getInitials(o.first_name, o.last_name, o.email)}
              </div>
              <div>
                <p className="font-medium text-sm leading-none">{o.first_name ? `${o.first_name} ${o.last_name}` : 'Guest'}</p>
                <p className="mt-1 text-[10px] text-zs-charcoal/50 leading-none">{o.email || 'No email'}</p>
              </div>
            </div>
          )},
          { key: "items", label: "Items" },
          { key: "payment_method", label: "Payment", render: (o) => <StatusBadge value={o.payment_method} /> },
          { key: "status", label: "Status", render: (o) => <StatusBadge value={o.status} /> },
          { key: "total_amount", label: "Total", render: (o) => <b>{formatPrice(o.total_amount)}</b>, className: "text-right" },
        ]}
      />

      {!loading && !error && filtered.length > 0 && (
        <div className="mt-3 flex items-center justify-between rounded-2xl border border-zs-beigeLine bg-white px-5 py-3.5 text-sm">
          <span className="text-zs-charcoal/60">
            {filtered.length} order{filtered.length === 1 ? "" : "s"}
          </span>
          <span className="font-medium text-zs-charcoal">
            Total: <b className="zs-display">{formatPrice(totalAmount)}</b>
          </span>
        </div>
      )}

      {/* Order detail drawer */}
      {selected && (
        <div className="fixed inset-0 z-50 flex justify-end bg-zs-charcoal/40" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setSelected(null)}>
          <div role="dialog" aria-modal="true" aria-label={`Order ${selected.id} details`} className="h-full w-full max-w-md overflow-y-auto bg-[var(--zs-white)] p-6 shadow-zs">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="zs-display text-xl font-semibold text-zs-charcoal">Order #{selected.id}</h2>
              <button aria-label="Close order details" onClick={() => setSelected(null)} className="rounded-full p-1.5 text-zs-charcoal/50 hover:bg-zs-beige"><X size={18} /></button>
            </div>

            <div className="mb-5 flex items-center justify-between rounded-xl bg-zs-beige/40 p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zs-gold/20 text-[11px] font-bold text-zs-gold">
                  {getInitials(selected.first_name, selected.last_name, selected.email)}
                </div>
                <div>
                  <p className="text-xs text-zs-charcoal/50">Customer</p>
                  <p className="text-sm font-medium text-zs-charcoal">{selected.email || "Guest"}</p>
                </div>
              </div>
              <StatusBadge value={selected.payment_method} />
            </div>

            <label className="mb-5 block text-sm">
              <span className="mb-1.5 block font-medium text-zs-charcoal">Order status</span>
              <Select value={selected.status} onChange={(e) => changeStatus(e.target.value)}>
                {STATUS_OPTIONS.filter((o) => o.value !== "all").map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </Select>
            </label>

            <h3 className="mb-2 text-sm font-medium text-zs-charcoal">Items</h3>
            {itemsLoading ? (
              <div className="space-y-2">{[...Array(2)].map((_, i) => <div key={i} className="h-12 animate-pulse rounded-xl bg-zs-beige" />)}</div>
            ) : items.length ? (
              <div className="divide-y divide-zs-beigeLine rounded-xl border border-zs-beigeLine">
                {items.map((it) => (
                  <div key={it.id} className="flex items-center gap-3 p-3.5 text-sm">
                    <div className="h-10 w-10 shrink-0 overflow-hidden rounded border border-zs-beigeLine bg-zs-beige/50">
                      {it.image_url ? (
                        <img src={resolveImg(it.image_url)} alt={it.name} className="h-full w-full object-cover" />
                      ) : (
                        <div className="h-full w-full bg-zs-beigeLine/30" />
                      )}
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-zs-charcoal">{it.name}</p>
                      <p className="text-xs text-zs-charcoal/60">Qty: {it.qty}</p>
                    </div>
                    <div className="font-medium text-zs-charcoal">{formatPrice(it.price * it.qty)}</div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-zs-beigeLine p-4 text-center text-sm text-zs-charcoal/50">
                Line items unavailable.
              </p>
            )}

            <div className="mt-5 flex items-center justify-between border-t border-zs-beigeLine pt-4 text-zs-charcoal">
              <span className="text-sm text-zs-charcoal/60">Order total</span>
              <span className="zs-display text-lg font-semibold">{formatPrice(selected.total_amount)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};