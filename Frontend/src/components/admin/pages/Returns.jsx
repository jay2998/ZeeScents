import { useMemo, useState } from "react";
import { CheckCircle2, Inbox, PackageSearch, Truck, Plus } from "lucide-react";
import { PageHeader } from "../components/ui/PageHeader";
import { StatCard } from "../components/ui/StatCard";
import { DataTable } from "../components/ui/DataTable";
import { StatusBadge } from "../components/ui/StatusBadge";
import { FilterSelect } from "../components/ui/FilterSelect";
import { useAdminResource } from "../hooks/useAdminResource";
import { createAdminReturn, getOrderItems, getOrders, getReturns } from "../api/adminService";
import { ReturnDrawer } from "../components/ReturnDrawer";
import { Button } from "../components/ui/Button";
import { Modal } from "../components/ui/Modal";
import { FormField, Select, TextInput, TextArea } from "../components/ui/FormField";
import { useToast } from "../components/ui/Toast";
import { getOrderContact } from "../components/OrderDetailsDrawer";

const STATUS_OPTIONS = [
  { value: "active", label: "Needs attention" },
  { value: "all", label: "All returns" },
  { value: "requested", label: "Requested" },
  { value: "approved", label: "Approved" },
  { value: "shipped_back", label: "Shipped back" },
  { value: "received", label: "Received" },
  { value: "completed", label: "Completed" },
  { value: "rejected", label: "Rejected" },
  { value: "cancelled", label: "Cancelled" },
  { value: "expired", label: "Expired" },
];
const ACTIVE = ["requested", "approved", "shipped_back", "received"];

const formatDate = (value) => (value ? new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "—");

export const Returns = () => {
  const { data: returns, loading, error, reload } = useAdminResource(getReturns, []);
  const { data: orders } = useAdminResource(getOrders, []);
  const { push } = useToast();
  const [status, setStatus] = useState("active");
  const [selectedId, setSelectedId] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [orderItems, setOrderItems] = useState([]);
  const [form, setForm] = useState({ order_id: "", order_item_id: "", quantity: "1", reason: "changed_mind", condition: "sealed", refund_method: "original", payout_type: "jazzcash", payout_account: "", payout_title: "", note: "", photos: [] });

  const selectedOrder = (orders || []).find((order) => String(order.id) === form.order_id);
  const needsPayout = form.refund_method === "original" && selectedOrder?.payment_method !== "jazzcash";
  const changeOrder = async (orderId) => {
    setForm((s) => ({ ...s, order_id: orderId, order_item_id: "" }));
    setOrderItems([]);
    if (!orderId) return;
    try { setOrderItems(await getOrderItems(orderId)); }
    catch { push("Couldn't load items for that order.", "error"); }
  };
  const submitNew = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const selectedItem = orderItems.find((item) => String(item.id) === form.order_item_id);
      await createAdminReturn({
        order_id: Number(form.order_id),
        items: [{ order_item_id: Number(form.order_item_id), quantity: Number(form.quantity), reason: form.reason, condition: form.condition, resolution: "refund" }],
        refund_method: form.refund_method,
        payout_details: needsPayout ? { type: form.payout_type, account: form.payout_account, title: form.payout_title } : null,
        note: form.note,
        photos: form.photos,
      });
      push(`Return added for ${selectedItem?.name || `order #${form.order_id}`}.`, "success");
      setAddOpen(false);
      reload();
    } catch (err) {
      push(err?.response?.data?.message || "Couldn't add this return.", "error");
    } finally { setSaving(false); }
  };

  const counts = useMemo(() => {
    const list = returns || [];
    const n = (...statuses) => list.filter((r) => statuses.includes(r.status)).length;
    return { review: n("requested"), transit: n("approved", "shipped_back"), inspect: n("received"), done: n("completed") };
  }, [returns]);

  const rows = useMemo(
    () => (returns || []).filter((r) => status === "all" || (status === "active" ? ACTIVE.includes(r.status) : r.status === status)),
    [returns, status]
  );

  return (
    <div>
      <PageHeader title="Returns" description="Review requests, track parcels coming back, inspect and resolve refunds, store credit and exchanges." actions={<Button variant="gold" icon={Plus} onClick={() => setAddOpen(true)}>Add return</Button>} />

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="To review" value={loading ? "—" : counts.review} icon={Inbox} tone="gold" />
        <StatCard label="On the way back" value={loading ? "—" : counts.transit} icon={Truck} tone="gold" />
        <StatCard label="To inspect & resolve" value={loading ? "—" : counts.inspect} icon={PackageSearch} tone="gold" />
        <StatCard label="Completed" value={loading ? "—" : counts.done} icon={CheckCircle2} tone="gold" />
      </div>

      <section className="mt-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-zs-charcoal/55">Click a return to see its items, photos and next step.</p>
          <FilterSelect label="Filter by status" value={status} onChange={setStatus} options={STATUS_OPTIONS} />
        </div>

        <DataTable
          loading={loading}
          error={error}
          onRetry={reload}
          emptyTitle={status === "active" ? "No returns need attention" : "No returns here"}
          rows={rows}
          onRowClick={(row) => setSelectedId(row.id)}
          columns={[
            { key: "rma", label: "Return", render: (r) => <span className="font-medium">{r.rma}</span> },
            { key: "order_id", label: "Order", render: (r) => `#${r.order_id}` },
            { key: "email", label: "Customer" },
            { key: "item_count", label: "Items", render: (r) => r.item_count },
            {
              key: "type",
              label: "Type",
              render: (r) => (
                <div className="flex flex-wrap gap-1.5">
                  <StatusBadge value={r.has_exchange ? "exchange" : r.refund_method === "store_credit" ? "store_credit" : "refund"} />
                  {r.is_fault ? <span className="rounded-full bg-red-50 px-2 py-1 text-[11px] font-medium text-red-700 ring-1 ring-inset ring-red-200">Our fault</span> : null}
                </div>
              ),
            },
            { key: "status", label: "Status", render: (r) => <StatusBadge value={r.status} /> },
            { key: "requested_at", label: "Requested", render: (r) => formatDate(r.requested_at) },
            {
              key: "ship_by",
              label: "Ship by",
              render: (r) => (r.status === "approved" ? formatDate(r.ship_by) : r.return_tracking ? <span className="font-mono text-xs">{r.return_tracking}</span> : "—"),
            },
          ]}
        />
      </section>

      <ReturnDrawer key={selectedId || "none"} returnId={selectedId} onClose={() => setSelectedId(null)} onChanged={reload} />

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add return" size="lg" footer={<>
        <Button variant="ghost" onClick={() => setAddOpen(false)}>Cancel</Button>
        <Button variant="gold" form="return-form" type="submit" disabled={saving}>{saving ? "Saving…" : "Add return"}</Button>
      </>}>
        <form id="return-form" onSubmit={submitNew}>
          <FormField label="Delivered order" htmlFor="return-order" required><Select id="return-order" data-autofocus required value={form.order_id} onChange={(e) => changeOrder(e.target.value)}><option value="">Select delivered order</option>{(orders || []).filter((order) => order.status === "delivered").map((order) => <option key={order.id} value={order.id}>#{order.id} · {getOrderContact(order).name || getOrderContact(order).email}</option>)}</Select></FormField>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Order item" htmlFor="return-item" required><Select id="return-item" required disabled={!orderItems.length} value={form.order_item_id} onChange={(e) => setForm((s) => ({ ...s, order_item_id: e.target.value }))}><option value="">Select item</option>{orderItems.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.qty} ordered</option>)}</Select></FormField>
            <FormField label="Quantity" htmlFor="return-quantity" required><TextInput id="return-quantity" type="number" min="1" max={orderItems.find((item) => String(item.id) === form.order_item_id)?.qty || 1} step="1" required value={form.quantity} onChange={(e) => setForm((s) => ({ ...s, quantity: e.target.value }))} /></FormField>
            <FormField label="Reason" htmlFor="return-reason" required><Select id="return-reason" value={form.reason} onChange={(e) => setForm((s) => ({ ...s, reason: e.target.value }))}><option value="changed_mind">Changed my mind</option><option value="damaged">Arrived damaged</option><option value="leaking">Bottle is leaking</option><option value="wrong_item">Received the wrong item</option><option value="not_as_described">Not as described</option><option value="other">Other</option></Select></FormField>
            <FormField label="Item condition" htmlFor="return-condition" required><Select id="return-condition" value={form.condition} onChange={(e) => setForm((s) => ({ ...s, condition: e.target.value }))}><option value="sealed">Sealed / unopened</option><option value="opened">Opened</option></Select></FormField>
            <FormField label="Refund type" htmlFor="return-refund-method" required><Select id="return-refund-method" value={form.refund_method} onChange={(e) => setForm((s) => ({ ...s, refund_method: e.target.value }))}><option value="original">Original payment</option><option value="store_credit">Store credit</option></Select></FormField>
            {needsPayout && <>
              <FormField label="Refund destination" htmlFor="return-payout-type" required><Select id="return-payout-type" value={form.payout_type} onChange={(e) => setForm((s) => ({ ...s, payout_type: e.target.value }))}><option value="jazzcash">JazzCash</option><option value="easypaisa">Easypaisa</option><option value="bank">Bank transfer</option></Select></FormField>
              <FormField label={form.payout_type === "bank" ? "IBAN" : "Wallet number"} htmlFor="return-payout-account" required><TextInput id="return-payout-account" required value={form.payout_account} onChange={(e) => setForm((s) => ({ ...s, payout_account: e.target.value }))} /></FormField>
              <FormField label="Account holder name" htmlFor="return-payout-title" required><TextInput id="return-payout-title" required value={form.payout_title} onChange={(e) => setForm((s) => ({ ...s, payout_title: e.target.value }))} /></FormField>
            </>}
          </div>
          {["damaged", "leaking", "wrong_item"].includes(form.reason) && <FormField label="Evidence photos" htmlFor="return-photos" required hint="At least one photo is required for damaged, leaking or wrong-item returns. Up to 4 images, 10 MB each."><TextInput id="return-photos" type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple required onChange={(e) => setForm((s) => ({ ...s, photos: Array.from(e.target.files || []).slice(0, 4) }))} /></FormField>}
          <FormField label="Customer note" htmlFor="return-note" hint="Optional"><TextArea id="return-note" rows={2} maxLength={1000} value={form.note} onChange={(e) => setForm((s) => ({ ...s, note: e.target.value }))} /></FormField>
          <p className="text-xs text-zs-charcoal/55">Returns follow the store's eligibility rules and available return quantities.</p>
        </form>
      </Modal>
    </div>
  );
};
