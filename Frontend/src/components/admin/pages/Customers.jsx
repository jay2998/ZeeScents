import { useMemo, useState, useEffect } from "react";
import { Mail, Phone, MapPin, MessageCircle, Users, ShoppingBag, Wallet, Repeat, Plus } from "lucide-react";
import { PageHeader } from "../components/ui/PageHeader";
import { StatCard } from "../components/ui/StatCard";
import { DataTable } from "../components/ui/DataTable";
import { SearchInput } from "../components/ui/SearchInput";
import { useAdminResource } from "../hooks/useAdminResource";
import { createCustomer, getCustomers, getCustomerOrders } from "../api/adminService";
import { formatPrice } from "../../../utils/price";
import { Modal } from "../components/ui/Modal";
import { Button } from "../components/ui/Button";
import { FormField, TextInput } from "../components/ui/FormField";
import { useToast } from "../components/ui/Toast";
import { StatusBadge } from "../components/ui/StatusBadge";

const fullName = (c) => [c.first_name, c.last_name].filter(Boolean).join(" ") || "Unnamed customer";
const initials = (c) => {
  const letters = `${c.first_name?.[0] || ""}${c.last_name?.[0] || ""}`.toUpperCase();
  return letters || c.email?.slice(0, 2).toUpperCase() || "?";
};
const formatDate = (value) => {
  const d = value ? new Date(value) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString() : value || "—";
};
// 03001234567 / +92 300 1234567 -> 923001234567 for wa.me links.
const whatsappNumber = (phone) => {
  const digits = String(phone).replace(/\D/g, "");
  return digits.startsWith("0") ? `92${digits.slice(1)}` : digits;
};

const DetailRow = ({ icon: Icon, label, children }) => (
  <div className="flex items-start gap-3">
    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-zs-charcoal/50 ring-1 ring-zs-beigeLine">
      <Icon size={14} />
    </span>
    <div className="min-w-0 flex-1">
      <p className="text-[11px] uppercase tracking-wide text-zs-charcoal/45">{label}</p>
      <div className="text-sm text-zs-charcoal">{children}</div>
    </div>
  </div>
);

export const Customers = () => {
  const { data: customers, loading, error, reload } = useAdminResource(getCustomers, []);
  const { push } = useToast();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ first_name: "", last_name: "", email: "", phone: "" });
  const [customerOrders, setCustomerOrders] = useState(null);

  useEffect(() => {
    if (!selected) {
      setCustomerOrders(null);
      return;
    }
    let cancelled = false;
    getCustomerOrders(selected.id).then((orders) => {
      if (!cancelled) setCustomerOrders(orders);
    }).catch(() => setCustomerOrders([]));
    return () => { cancelled = true; };
  }, [selected]);

  const submitNew = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await createCustomer(form);
      push("Customer added. They can set their password using Forgot password.", "success");
      setAddOpen(false);
      setForm({ first_name: "", last_name: "", email: "", phone: "" });
      reload();
    } catch (err) {
      push(err?.response?.data?.message || "Couldn't add this customer.", "error");
    } finally { setSaving(false); }
  };

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return (customers || []).filter((c) =>
      !query || [fullName(c), c.email, c.phone].some((v) => v && String(v).toLowerCase().includes(q))
    );
  }, [customers, query]);

  // Real totals from the customers loaded below, so the cards match the table.
  const summary = useMemo(() => {
    const list = customers || [];
    return {
      total: list.length,
      orders: list.reduce((sum, c) => sum + Number(c.order_count || 0), 0),
      spend: list.reduce((sum, c) => sum + Number(c.total_spent || 0), 0),
      repeat: list.filter((c) => Number(c.order_count || 0) > 1).length,
    };
  }, [customers]);

  return (
    <div>
      <PageHeader title="Customers" description="See who's buying, how often, and how much they've spent." actions={<Button variant="gold" icon={Plus} onClick={() => setAddOpen(true)}>Add customer</Button>} />

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Customers" value={loading ? "—" : summary.total} icon={Users} tone="gold" />
        <StatCard label="Orders placed" value={loading ? "—" : summary.orders} icon={ShoppingBag} tone="gold" />
        <StatCard label="Lifetime spend" value={loading ? "—" : formatPrice(summary.spend)} icon={Wallet} tone="gold" />
        <StatCard label="Repeat customers" value={loading ? "—" : summary.repeat} icon={Repeat} tone="gold" />
      </div>

      <section className="mt-8">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zs-gold/15 text-zs-gold">
              <Users size={18} strokeWidth={1.75} />
            </span>
            <div>
              <h2 className="zs-display text-base font-semibold leading-tight text-zs-charcoal">All customers</h2>
              <p className="mt-1 text-sm leading-snug text-zs-charcoal/55">Click a customer to see their contact details and spend.</p>
            </div>
          </div>
        </div>

        <div className="mb-4 rounded-3xl border border-zs-beigeLine bg-white p-3 shadow-sm">
          <SearchInput value={query} onChange={setQuery} placeholder="Search by name, email or phone…" label="Search customers" />
        </div>

        <DataTable
          loading={loading}
          error={error}
          onRetry={reload}
          emptyTitle="No customers found"
          rows={filtered}
          onRowClick={setSelected}
          columns={[
            {
              key: "name", label: "Customer",
              render: (c) => (
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zs-gold/15 text-[11px] font-bold text-zs-gold">{initials(c)}</span>
                  <span className="font-medium text-zs-charcoal">{fullName(c)}</span>
                </div>
              ),
            },
            { key: "email", label: "Email" },
            { key: "phone", label: "Phone", render: (c) => c.phone || <span className="text-zs-charcoal/30">—</span> },
            { key: "order_count", label: "Orders", render: (c) => <span className="tabular-nums">{c.order_count}</span> },
            { key: "joined_at", label: "Joined", render: (c) => formatDate(c.joined_at) },
            { key: "total_spent", label: "Lifetime spend", render: (c) => <b>{formatPrice(c.total_spent)}</b>, className: "text-right" },
          ]}
        />

        {!loading && !error && filtered.length > 0 && (
          <div className="mt-3 flex items-center justify-between rounded-3xl border border-zs-beigeLine bg-white px-6 py-4 text-sm shadow-sm">
            <span className="text-zs-charcoal/60">
              Showing {filtered.length} of {summary.total} customer{summary.total === 1 ? "" : "s"}
            </span>
          </div>
        )}
      </section>

      <Modal open={!!selected} onClose={() => setSelected(null)} title="Customer details" size="sm">
        {selected && (
          <div>
            <div className="mb-5 flex items-center gap-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-zs-gold/15 text-sm font-bold text-zs-gold">
                {initials(selected)}
              </span>
              <div className="min-w-0">
                <p className="truncate font-semibold text-zs-charcoal">{fullName(selected)}</p>
                <p className="text-xs text-zs-charcoal/50">Customer since {formatDate(selected.joined_at)}</p>
              </div>
            </div>

            <div className="mb-4 space-y-3.5 rounded-2xl bg-zs-beige/40 p-4">
              <DetailRow icon={Phone} label="Phone">
                {selected.phone ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <a href={`tel:${selected.phone}`} className="font-medium hover:underline">{selected.phone}</a>
                    <a
                      href={`https://wa.me/${whatsappNumber(selected.phone)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200 hover:bg-emerald-100"
                    >
                      <MessageCircle size={11} /> WhatsApp
                    </a>
                  </div>
                ) : (
                  <span className="italic text-zs-charcoal/40">Not provided</span>
                )}
              </DetailRow>
              <DetailRow icon={Mail} label="Email">
                <a href={`mailto:${selected.email}`} className="break-all hover:underline">{selected.email}</a>
              </DetailRow>
              {selected.city || selected.country ? (
                <DetailRow icon={MapPin} label="Location">{[selected.city, selected.country].filter(Boolean).join(", ")}</DetailRow>
              ) : null}
            </div>

            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-2xl border border-zs-beigeLine p-4">
                <dt className="text-xs text-zs-charcoal/50">Orders placed</dt>
                <dd className="zs-display mt-1 text-lg font-semibold text-zs-charcoal">{selected.order_count}</dd>
              </div>
              <div className="rounded-2xl border border-zs-beigeLine p-4">
                <dt className="text-xs text-zs-charcoal/50">Lifetime spend</dt>
                <dd className="zs-display mt-1 text-lg font-semibold text-zs-charcoal">{formatPrice(selected.total_spent)}</dd>
              </div>
            </dl>

            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-zs-charcoal/50">Recent orders</h3>
                {customerOrders === null && <span className="text-xs text-zs-charcoal/40 italic">Loading…</span>}
              </div>
              {customerOrders ? (
                <div className="rounded-2xl border border-zs-beigeLine bg-white p-4">
                  {customerOrders.length === 0 ? (
                    <p className="text-xs text-zs-charcoal/40 text-center py-4">No orders yet</p>
                  ) : (
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-zs-beigeLine">
                          <th className="px-4 py-2 text-left text-[10px] font-medium uppercase tracking-wide text-zs-charcoal/50">Order</th>
                          <th className="px-4 py-2 text-left text-[10px] font-medium uppercase tracking-wide text-zs-charcoal/50">Placed</th>
                          <th className="px-4 py-2 text-left text-[10px] font-medium uppercase tracking-wide text-zs-charcoal/50">Fulfillment</th>
                          <th className="px-4 py-2 text-right text-[10px] font-medium uppercase tracking-wide text-zs-charcoal/50">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {customerOrders.slice(0, 5).map((o) => (
                          <tr key={o.id} className="border-b border-zs-beigeLine/50 last:border-0">
                            <td className="px-4 py-2 text-zs-charcoal font-mono">#{o.id}</td>
                            <td className="px-4 py-2 text-zs-charcoal/60">{formatDate(o.created_at)}</td>
                            <td className="px-4 py-2"><StatusBadge value={String(o.status || "pending").replace(/^\w/, (l) => l.toUpperCase())} /></td>
                            <td className="px-4 py-2 text-right tabular-nums text-zs-charcoal">{formatPrice(o.total_amount || 0)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        )}
      </Modal>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add customer" size="sm" footer={<>
        <Button variant="ghost" onClick={() => setAddOpen(false)}>Cancel</Button>
        <Button variant="gold" type="submit" form="customer-form" disabled={saving}>{saving ? "Saving…" : "Add customer"}</Button>
      </>}>
        <form id="customer-form" onSubmit={submitNew}>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="First name" htmlFor="customer-first" required><TextInput id="customer-first" data-autofocus required maxLength={80} value={form.first_name} onChange={(e) => setForm((s) => ({ ...s, first_name: e.target.value }))} /></FormField>
            <FormField label="Last name" htmlFor="customer-last" required><TextInput id="customer-last" required maxLength={80} value={form.last_name} onChange={(e) => setForm((s) => ({ ...s, last_name: e.target.value }))} /></FormField>
          </div>
          <FormField label="Email" htmlFor="customer-email" required><TextInput id="customer-email" type="email" required value={form.email} onChange={(e) => setForm((s) => ({ ...s, email: e.target.value }))} /></FormField>
          <FormField label="Phone" htmlFor="customer-phone" hint="Optional"><TextInput id="customer-phone" type="tel" maxLength={20} value={form.phone} onChange={(e) => setForm((s) => ({ ...s, phone: e.target.value }))} /></FormField>
          <p className="text-xs text-zs-charcoal/55">A secure account is created. The customer can set their password from the Forgot password page.</p>
        </form>
      </Modal>
    </div>
  );
};
