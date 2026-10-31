import { useMemo, useState } from "react";
import { Boxes, History, Pencil, Plus, SlidersHorizontal } from "lucide-react";
import { PageHeader } from "../components/ui/PageHeader";
import { StatCard } from "../components/ui/StatCard";
import { DataTable } from "../components/ui/DataTable";
import { StatusBadge } from "../components/ui/StatusBadge";
import { SearchInput } from "../components/ui/SearchInput";
import { Button } from "../components/ui/Button";
import { Modal } from "../components/ui/Modal";
import { FormField, TextInput, TextArea, Select } from "../components/ui/FormField";
import { useAdminResource } from "../hooks/useAdminResource";
import { useToast } from "../components/ui/Toast";
import { adjustMaterialStock, createMaterial, getMaterialMovements, getMaterials, updateMaterial } from "../api/adminService";

const EMPTY = { name: "", description: "", unit: "g", quantity: "0", low_stock_threshold: "0", unit_cost: "0" };
const REASONS = [
  ["count_correction", "Stock count correction"],
  ["purchase", "Stock received"],
  ["used", "Used in production"],
  ["damaged", "Damaged / lost"],
  ["other", "Other"],
];
const formatQty = (value) => Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 3 });

export const Materials = () => {
  const { data: materials, loading, error, reload } = useAdminResource(getMaterials, []);
  const { push } = useToast();
  const [query, setQuery] = useState("");
  const [editor, setEditor] = useState(null);
  const [adjusting, setAdjusting] = useState(null);
  const [history, setHistory] = useState(null);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => (materials || []).filter((item) =>
    !query || item.name.toLowerCase().includes(query.toLowerCase()) || item.description?.toLowerCase().includes(query.toLowerCase())
  ), [materials, query]);
  const totals = useMemo(() => {
    const list = materials || [];
    return {
      count: list.length,
      low: list.filter((item) => item.level === "low_stock").length,
      out: list.filter((item) => item.level === "out_of_stock").length,
    };
  }, [materials]);

  const openCreate = () => setEditor({ mode: "create", form: { ...EMPTY } });
  const openEdit = (item) => setEditor({ mode: "edit", form: {
    name: item.name,
    description: item.description || "",
    unit: item.unit,
    quantity: String(item.quantity),
    low_stock_threshold: String(item.low_stock_threshold),
    unit_cost: String(item.unit_cost),
  }, item });

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    const body = {
      name: editor.form.name,
      description: editor.form.description,
      unit: editor.form.unit,
      low_stock_threshold: Number(editor.form.low_stock_threshold),
      unit_cost: Number(editor.form.unit_cost),
      ...(editor.mode === "create" ? { quantity: Number(editor.form.quantity) } : {}),
    };
    try {
      if (editor.mode === "create") await createMaterial(body);
      else await updateMaterial(editor.item.id, body);
      push(editor.mode === "create" ? "Material added." : "Material updated.", "success");
      setEditor(null);
      reload();
    } catch (err) {
      push(err?.response?.data?.message || "Couldn't save this material.", "error");
    } finally {
      setBusy(false);
    }
  };

  const submitAdjustment = async (event) => {
    event.preventDefault();
    const amount = Number(adjusting.amount);
    if (!Number.isFinite(amount) || amount <= 0) return push("Enter a quantity greater than zero.", "error");
    setBusy(true);
    try {
      await adjustMaterialStock(adjusting.item.id, {
        delta: adjusting.direction === "remove" ? -amount : amount,
        reason: adjusting.reason,
        note: adjusting.note,
      });
      push(`Stock for ${adjusting.item.name} updated.`, "success");
      setAdjusting(null);
      reload();
    } catch (err) {
      push(err?.response?.data?.message || "Couldn't adjust material stock.", "error");
    } finally {
      setBusy(false);
    }
  };

  const openHistory = async (item) => {
    setHistory({ item, rows: [], loading: true });
    try {
      const rows = await getMaterialMovements(item.id);
      setHistory({ item, rows, loading: false });
    } catch {
      setHistory(null);
      push("Couldn't load material stock history.", "error");
    }
  };

  return (
    <div>
      <PageHeader title="Materials" description="Manage ingredients and raw material stock separately from products." actions={
        <Button variant="gold" icon={Plus} onClick={openCreate}>Add material</Button>
      } />

      <div className="grid gap-5 sm:grid-cols-3">
        <StatCard label="Materials" value={loading ? "—" : totals.count} icon={Boxes} tone="gold" />
        <StatCard label="Low stock" value={loading ? "—" : totals.low} icon={SlidersHorizontal} tone="gold" />
        <StatCard label="Out of stock" value={loading ? "—" : totals.out} icon={History} tone="gold" />
      </div>

      <div className="mb-4 mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex-1"><SearchInput value={query} onChange={setQuery} placeholder="Search materials…" /></div>
      </div>

      <DataTable
        loading={loading}
        error={error}
        onRetry={reload}
        emptyTitle="No materials found"
        emptyDescription="Add ingredients and raw materials to start tracking their stock."
        rows={filtered}
        columns={[
          { key: "name", label: "Material", render: (item) => <div><p className="font-medium">{item.name}</p>{item.description ? <p className="max-w-xs truncate text-xs text-zs-charcoal/50">{item.description}</p> : null}</div> },
          { key: "quantity", label: "On hand", className: "text-right", render: (item) => <span className="tabular-nums">{formatQty(item.quantity)} {item.unit}</span> },
          { key: "threshold", label: "Low stock at", className: "text-right", render: (item) => <span className="tabular-nums text-zs-charcoal/60">{formatQty(item.low_stock_threshold)} {item.unit}</span> },
          { key: "unit_cost", label: "Unit cost", className: "text-right", render: (item) => <span className="tabular-nums">PKR {Number(item.unit_cost).toFixed(2)} / {item.unit}</span> },
          { key: "stock_value", label: "Stock value", className: "text-right", render: (item) => <span className="tabular-nums">PKR {Number(item.stock_value).toFixed(2)}</span> },
          { key: "level", label: "Level", render: (item) => <StatusBadge value={item.level} /> },
          { key: "actions", label: "", className: "text-right", render: (item) => <div className="flex justify-end gap-1">
            <button type="button" aria-label={`Edit ${item.name}`} title="Edit material" onClick={() => openEdit(item)} className="rounded-lg p-2 text-zs-charcoal/60 hover:bg-zs-beige"><Pencil size={16} /></button>
            <button type="button" aria-label={`Adjust ${item.name} stock`} title="Adjust stock" onClick={() => setAdjusting({ item, direction: "add", amount: "", reason: "count_correction", note: "" })} className="rounded-lg p-2 text-zs-charcoal/60 hover:bg-zs-beige"><SlidersHorizontal size={16} /></button>
            <button type="button" aria-label={`History for ${item.name}`} title="Stock history" onClick={() => openHistory(item)} className="rounded-lg p-2 text-zs-charcoal/60 hover:bg-zs-beige"><History size={16} /></button>
          </div> },
        ]}
      />

      <p className="mt-5 rounded-2xl bg-zs-beige/40 px-4 py-3 text-xs leading-relaxed text-zs-charcoal/60">Material stock is tracked independently from sellable product inventory. Use Adjust stock to record received, used, damaged, or corrected quantities; each change is kept in the stock history.</p>

      <Modal open={!!editor} onClose={() => setEditor(null)} title={editor?.mode === "create" ? "Add material" : "Edit material"} footer={<>
        <Button variant="ghost" onClick={() => setEditor(null)}>Cancel</Button>
        <Button variant="gold" form="material-form" type="submit" disabled={busy}>{busy ? "Saving…" : editor?.mode === "create" ? "Add material" : "Save changes"}</Button>
      </>}>
        {editor && <form id="material-form" onSubmit={submit}>
          <FormField label="Material name" htmlFor="material-name" required><TextInput id="material-name" data-autofocus required maxLength={180} value={editor.form.name} onChange={(e) => setEditor((s) => ({ ...s, form: { ...s.form, name: e.target.value } }))} placeholder="e.g. Sandalwood oil" /></FormField>
          <FormField label="Description" htmlFor="material-description" hint="Optional notes about supplier, grade, or use."><TextArea id="material-description" rows={2} maxLength={500} value={editor.form.description} onChange={(e) => setEditor((s) => ({ ...s, form: { ...s.form, description: e.target.value } }))} /></FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Unit" htmlFor="material-unit" required hint="Examples: g, ml, pcs"><TextInput id="material-unit" required maxLength={24} value={editor.form.unit} onChange={(e) => setEditor((s) => ({ ...s, form: { ...s.form, unit: e.target.value } }))} /></FormField>
            <FormField label="Low stock threshold" htmlFor="material-threshold"><TextInput id="material-threshold" type="number" min="0" step="0.001" value={editor.form.low_stock_threshold} onChange={(e) => setEditor((s) => ({ ...s, form: { ...s.form, low_stock_threshold: e.target.value } }))} /></FormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {editor.mode === "create" && <FormField label="Opening quantity" htmlFor="material-quantity"><TextInput id="material-quantity" type="number" min="0" step="0.001" value={editor.form.quantity} onChange={(e) => setEditor((s) => ({ ...s, form: { ...s.form, quantity: e.target.value } }))} /></FormField>}
            <FormField label="Unit cost (PKR)" htmlFor="material-cost"><TextInput id="material-cost" type="number" min="0" step="0.01" value={editor.form.unit_cost} onChange={(e) => setEditor((s) => ({ ...s, form: { ...s.form, unit_cost: e.target.value } }))} /></FormField>
          </div>
          {editor.mode === "edit" && <p className="-mt-1 text-xs text-zs-charcoal/55">Current stock: {formatQty(editor.item.quantity)} {editor.item.unit}. Change quantities with Adjust stock to keep a movement record.</p>}
        </form>}
      </Modal>

      <Modal open={!!adjusting} onClose={() => setAdjusting(null)} title={adjusting ? `Adjust stock — ${adjusting.item.name}` : ""} size="sm" footer={<>
        <Button variant="secondary" onClick={() => setAdjusting(null)}>Cancel</Button>
        <Button type="submit" form="material-adjust-form" loading={busy}>Save adjustment</Button>
      </>}>
        {adjusting && <form id="material-adjust-form" onSubmit={submitAdjustment}>
          <p className="mb-4 text-sm text-zs-charcoal/60">On hand: {formatQty(adjusting.item.quantity)} {adjusting.item.unit}</p>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Change" htmlFor="material-direction"><Select id="material-direction" value={adjusting.direction} onChange={(e) => setAdjusting((s) => ({ ...s, direction: e.target.value }))}><option value="add">Add stock</option><option value="remove">Remove stock</option></Select></FormField>
            <FormField label={`Quantity (${adjusting.item.unit})`} htmlFor="material-adjust-qty" required><TextInput id="material-adjust-qty" data-autofocus type="number" min="0.001" step="0.001" required value={adjusting.amount} onChange={(e) => setAdjusting((s) => ({ ...s, amount: e.target.value }))} /></FormField>
          </div>
          <FormField label="Reason" htmlFor="material-reason" required><Select id="material-reason" value={adjusting.reason} onChange={(e) => setAdjusting((s) => ({ ...s, reason: e.target.value }))}>{REASONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select></FormField>
          <FormField label="Note" htmlFor="material-note" hint="Optional"><TextArea id="material-note" rows={2} maxLength={255} value={adjusting.note} onChange={(e) => setAdjusting((s) => ({ ...s, note: e.target.value }))} /></FormField>
        </form>}
      </Modal>

      <Modal open={!!history} onClose={() => setHistory(null)} title={history ? `Stock history — ${history.item.name}` : ""} size="lg">
        {history && <DataTable loading={history.loading} emptyTitle="No stock movements yet" rows={history.rows} columns={[
          { key: "created_at", label: "When", render: (row) => <span className="whitespace-nowrap text-xs">{new Date(row.created_at).toLocaleString()}</span> },
          { key: "type", label: "Movement", render: (row) => <div><p className="font-medium">{row.type === "opening" ? "Opening stock" : REASONS.find(([reason]) => reason === row.reason)?.[1] || "Adjustment"}</p>{row.note && row.type !== "opening" ? <p className="text-xs text-zs-charcoal/55">{row.note}</p> : null}</div> },
          { key: "change", label: "Change", className: "text-right", render: (row) => <span className={Number(row.quantity_change) >= 0 ? "tabular-nums text-emerald-700" : "tabular-nums text-red-700"}>{Number(row.quantity_change) > 0 ? "+" : ""}{formatQty(row.quantity_change)} {history.item.unit}</span> },
          { key: "after", label: "On hand after", className: "text-right", render: (row) => <b className="tabular-nums">{formatQty(row.quantity_after)} {history.item.unit}</b> },
          { key: "by", label: "By", render: (row) => <span className="text-xs">{row.admin_name || "Admin"}</span> },
        ]} />}
      </Modal>
    </div>
  );
};
