import { useMemo, useState } from "react";
import { ShoppingBag, Clock, Truck, CheckCircle2, Plus, Trash2, Printer, Upload } from "lucide-react";
import { PageHeader } from "../components/ui/PageHeader";
import { StatCard } from "../components/ui/StatCard";
import { DataTable } from "../components/ui/DataTable";
import { StatusBadge } from "../components/ui/StatusBadge";
import { SearchInput } from "../components/ui/SearchInput";
import { FilterSelect } from "../components/ui/FilterSelect";
import { OrderDetailsDrawer, getOrderContact } from "../components/OrderDetailsDrawer";
import { OrderReceipt } from "../components/OrderReceipt";
import { ImportCustomersCsvModal } from "../components/ImportCustomersCsvModal";
import { useAdminResource } from "../hooks/useAdminResource";
import { createAdminOrder, getCustomers, getOrders, getProducts } from "../api/adminService";
import { formatPrice } from "../../../utils/price";
import { Button } from "../components/ui/Button";
import { Modal } from "../components/ui/Modal";
import { FormField, Select, TextInput } from "../components/ui/FormField";
import { useToast } from "../components/ui/Toast";

const STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "pending", label: "Unconfirmed" },
  { value: "processing", label: "Unfulfilled (to ship)" },
  { value: "shipped", label: "In transit" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
];

const FULFILLMENT_LABEL = { pending: "Unconfirmed", processing: "Unfulfilled", shipped: "In transit" };

const initialsOf = (name, email) => {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return email ? email.slice(0, 2).toUpperCase() : "?";
};

const formatDate = (value) => {
  const d = value ? new Date(value) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString() : "—";
};

export const Orders = () => {
  const { data: orders, loading, error, reload: reloadOrders, setData } = useAdminResource(getOrders, []);
  const { data: customers, reload: reloadCustomers } = useAdminResource(getCustomers, []);
  const { data: products } = useAdminResource(getProducts, []);
  const { push } = useToast();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [selected, setSelected] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ customer_id: "", items: [{ product_id: "", quantity: "1" }], payment_method: "cod", address: { fullName: "", phone: "", line1: "", line2: "", city: "", state: "", postalCode: "", country: "Pakistan" } });

  const updateAddress = (key, value) => setForm((s) => ({ ...s, address: { ...s.address, [key]: value } }));
  const submitNew = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const result = await createAdminOrder({ customer_id: Number(form.customer_id), items: form.items.map((item) => ({ product_id: Number(item.product_id), quantity: Number(item.quantity) })), payment_method: form.payment_method, shipping_address: form.address });
      push(`Order #${result.id} added.`, "success");
      setAddOpen(false);
      reloadOrders();
    } catch (err) {
      push(err?.response?.data?.message || "Couldn't add this order.", "error");
    } finally { setSaving(false); }
  };

  const filtered = useMemo(() => {
    return (orders || []).filter((o) => {
      const c = getOrderContact(o);
      const q = query.toLowerCase();
      const matchesQuery = !query || String(o.id).includes(query) || [c.email, c.name, c.phone].some((v) => v && String(v).toLowerCase().includes(q));
      const matchesStatus = status === "all" || o.status === status;
      return matchesQuery && matchesStatus;
    });
  }, [orders, query, status]);

  const totalAmount = useMemo(() => filtered.reduce((sum, o) => sum + Number(o.total_amount || 0), 0), [filtered]);

  // Real counts from all orders (not just the filtered ones).
  const counts = useMemo(() => {
    const list = orders || [];
    const n = (...statuses) => list.filter((o) => statuses.includes(o.status)).length;
    return { total: list.length, pending: n("pending"), inProgress: n("processing", "shipped"), delivered: n("delivered") };
  }, [orders]);

  const handleStatusChange = (order, newStatus) => {
    setData((prev) => prev.map((o) => (o.id === order.id ? { ...o, status: newStatus } : o)));
    setSelected((cur) => (cur && cur.id === order.id ? { ...cur, status: newStatus } : cur));
  };

  return (
    <div>
      <PageHeader title="Orders" description="Track and fulfil customer orders across all payment methods." actions={<>
        <Button variant="gold" icon={Plus} onClick={() => setAddOpen(true)}>Add order</Button>
        <Button variant="secondary" icon={Upload} onClick={() => setImportOpen(true)}>Import Customers CSV</Button>
      </>} />

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Orders" value={loading ? "—" : counts.total} icon={ShoppingBag} tone="gold" />
        <StatCard label="Pending" value={loading ? "—" : counts.pending} icon={Clock} tone="gold" />
        <StatCard label="In progress" value={loading ? "—" : counts.inProgress} icon={Truck} tone="gold" />
        <StatCard label="Delivered" value={loading ? "—" : counts.delivered} icon={CheckCircle2} tone="gold" />
      </div>

      <section className="mt-8">
        <div className="mb-4 flex items-center gap-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zs-gold/15 text-zs-gold">
            <ShoppingBag size={18} strokeWidth={1.75} />
          </span>
          <div>
            <h2 className="zs-display text-base font-semibold leading-tight text-zs-charcoal">All orders</h2>
            <p className="mt-1 text-sm leading-snug text-zs-charcoal/55">Click an order to see the customer, contact number and items.</p>
          </div>
        </div>

        <div className="mb-4 flex flex-col gap-3 rounded-3xl border border-zs-beigeLine bg-white p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <SearchInput value={query} onChange={setQuery} placeholder="Search by order #, name, email or phone…" label="Search orders" />
          <FilterSelect label="Filter by status" value={status} onChange={setStatus} options={STATUS_OPTIONS} />
        </div>

        <DataTable
          loading={loading}
          error={error}
          onRetry={reloadOrders}
          emptyTitle="No orders match your filters"
          rows={filtered}
          onRowClick={setSelected}
          columns={[
            { key: "id", label: "Order", render: (o) => <span className="font-medium">#{o.id}</span> },
            { key: "customer", label: "Customer", render: (o) => {
              const c = getOrderContact(o);
              return (
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zs-gold/15 text-[11px] font-bold text-zs-gold">
                    {initialsOf(c.name, c.email)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium leading-none text-zs-charcoal">{c.name || "Guest"}</p>
                    <p className="mt-1 truncate text-[11px] leading-none text-zs-charcoal/50">
                      {[c.email || "No email", c.phone].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                </div>
              );
            } },
            { key: "placed_at", label: "Placed", render: (o) => <span className="text-zs-charcoal/65">{formatDate(o.placed_at)}</span> },
            { key: "items", label: "Items", render: (o) => <span className="tabular-nums">{o.items}</span> },
            { key: "payment_method", label: "Payment", render: (o) => <StatusBadge value={o.payment_method} /> },
            { key: "status", label: "Fulfillment", render: (o) => (
              <div>
                <StatusBadge value={FULFILLMENT_LABEL[o.status] || o.status} />
                {o.tracking && ["shipped", "delivered"].includes(o.status) ? <p className="mt-1 font-mono text-[11px] text-zs-charcoal/50">{o.tracking}</p> : null}
              </div>
            ) },
            { key: "total_amount", label: "Total", render: (o) => <b>{formatPrice(o.total_amount)}</b>, className: "text-right" },
            { key: "receipt", label: "", className: "w-12 text-right", render: (o) => (
              <button
                type="button"
                title="Print receipt"
                aria-label={`Print receipt for order ${o.id}`}
                onClick={(e) => { e.stopPropagation(); setReceipt(o); }}
                className="rounded-lg p-2 text-zs-charcoal/50 ring-1 ring-zs-beigeLine transition-colors hover:bg-zs-gold/10 hover:text-zs-gold"
              >
                <Printer size={15} strokeWidth={1.75} />
              </button>
            ) },
          ]}
        />

        {!loading && !error && filtered.length > 0 && (
          <div className="mt-3 flex items-center justify-between rounded-3xl border border-zs-beigeLine bg-white px-6 py-4 text-sm shadow-sm">
            <span className="text-zs-charcoal/60">
              {filtered.length} order{filtered.length === 1 ? "" : "s"}
            </span>
            <span className="font-medium text-zs-charcoal">
              Total: <b className="zs-display">{formatPrice(totalAmount)}</b>
            </span>
          </div>
        )}
      </section>

      <OrderDetailsDrawer order={selected} onClose={() => setSelected(null)} onStatusChange={handleStatusChange} onPrint={(o) => setReceipt(o)} />

      <OrderReceipt order={receipt} onClose={() => setReceipt(null)} />

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add order" size="lg" footer={<>
        <Button variant="ghost" onClick={() => setAddOpen(false)}>Cancel</Button>
        <Button variant="gold" type="submit" form="order-form" disabled={saving}>{saving ? "Saving…" : "Create order"}</Button>
      </>}>
        <form id="order-form" onSubmit={submitNew}>
          <FormField label="Customer" htmlFor="order-customer" required><Select id="order-customer" data-autofocus required value={form.customer_id} onChange={(e) => {
            const customer = (customers || []).find((c) => String(c.id) === e.target.value);
            setForm((s) => ({ ...s, customer_id: e.target.value, address: { ...s.address, fullName: customer ? `${customer.first_name} ${customer.last_name}`.trim() : "", phone: customer?.phone || "" } }));
          }}><option value="">Select customer</option>{(customers || []).map((c) => <option key={c.id} value={c.id}>{c.first_name} {c.last_name} · {c.email}</option>)}</Select></FormField>
          <div className="mb-2 flex items-center justify-between"><h3 className="text-sm font-semibold">Products</h3><Button type="button" variant="secondary" className="px-3 py-1.5 text-xs" onClick={() => setForm((s) => ({ ...s, items: [...s.items, { product_id: "", quantity: "1" }] }))}>Add item</Button></div>
          {form.items.map((line, index) => <div key={index} className="mb-3 grid grid-cols-[1fr_110px_auto] items-end gap-3">
            <FormField label={index === 0 ? "Product" : `Product ${index + 1}`} htmlFor={`order-product-${index}`} required><Select id={`order-product-${index}`} required value={line.product_id} onChange={(e) => setForm((s) => ({ ...s, items: s.items.map((item, i) => i === index ? { ...item, product_id: e.target.value } : item) }))}><option value="">Select product</option>{(products || []).filter((p) => p.status === "active").map((p) => <option key={p.id} value={p.id}>{p.name} · {formatPrice(p.final_price)}</option>)}</Select></FormField>
            <FormField label="Quantity" htmlFor={`order-qty-${index}`} required><TextInput id={`order-qty-${index}`} type="number" min="1" step="1" required value={line.quantity} onChange={(e) => setForm((s) => ({ ...s, items: s.items.map((item, i) => i === index ? { ...item, quantity: e.target.value } : item) }))} /></FormField>
            {form.items.length > 1 ? <button type="button" aria-label="Remove item" onClick={() => setForm((s) => ({ ...s, items: s.items.filter((_, i) => i !== index) }))} className="mb-5 rounded-lg p-2 text-red-600 hover:bg-red-50"><Trash2 size={16} /></button> : <span />}
          </div>)}
          <div className="mb-1 mt-4 flex items-center justify-between"><h3 className="text-sm font-semibold">Shipping address</h3><span className="text-xs text-zs-charcoal/50">Required for delivery</span></div>
          <div className="grid gap-3 sm:grid-cols-2">
            {[["fullName", "Recipient name"], ["phone", "Phone"], ["line1", "Address line 1"], ["line2", "Address line 2"], ["city", "City"], ["state", "State / province"], ["postalCode", "Postal code"], ["country", "Country"]].map(([key, label]) => <FormField key={key} label={label} htmlFor={`order-${key}`} required={!["line2", "state", "postalCode"].includes(key)}><TextInput id={`order-${key}`} required={!["line2", "state", "postalCode"].includes(key)} value={form.address[key]} onChange={(e) => updateAddress(key, e.target.value)} /></FormField>)}
            <FormField label="Payment method" htmlFor="order-method" required><Select id="order-method" value={form.payment_method} onChange={(e) => setForm((s) => ({ ...s, payment_method: e.target.value }))}><option value="cod">Cash on delivery</option><option value="jazzcash">JazzCash</option><option value="easypaisa">Easypaisa</option></Select></FormField>
          </div>
          <p className="text-xs text-zs-charcoal/55">The server calculates current product prices and shipping, then reserves stock for the new order.</p>
        </form>
      </Modal>

      <ImportCustomersCsvModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={() => {
          reloadOrders();
          reloadCustomers();
        }}
      />

    </div>
  );
};
