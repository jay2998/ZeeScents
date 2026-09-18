import { useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { PageHeader } from "../components/ui/PageHeader";
import { DataTable } from "../components/ui/DataTable";
import { StatusBadge } from "../components/ui/StatusBadge";
import { Button } from "../components/ui/Button";
import { Modal } from "../components/ui/Modal";
import { ConfirmModal } from "../components/ui/ConfirmModal";
import { FormField, TextInput, Select } from "../components/ui/FormField";
import { useAdminResource } from "../hooks/useAdminResource";
import { useToast } from "../components/ui/Toast";
import { getPromotions, savePromotion, deletePromotion } from "../api/adminService";

const emptyForm = { code: "", type: "percentage", value: "", status: "active", expires_at: "" };

export const Promotions = () => {
  const { data: promotions, loading, error, reload, setData } = useAdminResource(getPromotions, []);
  const { push } = useToast();
  const [modal, setModal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...modal.form, value: Number(modal.form.value) };
      const saved = await savePromotion(payload);
      setData((prev) => {
        const exists = prev?.some((p) => p.id === saved.id);
        return exists ? prev.map((p) => (p.id === saved.id ? { ...p, ...saved } : p)) : [{ usage: 0, ...saved }, ...(prev || [])];
      });
      push(modal.mode === "create" ? "Promotion created." : "Promotion updated.", "success");
      setModal(null);
    } catch {
      push("Couldn't save this promotion.", "error");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    try {
      await deletePromotion(pendingDelete.id);
      setData((prev) => prev.filter((p) => p.id !== pendingDelete.id));
      push("Promotion removed.", "success");
    } catch {
      push("Couldn't remove this promotion.", "error");
    } finally {
      setPendingDelete(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Promotions"
        description="Discount codes and campaigns across the store."
        actions={<Button icon={Plus} onClick={() => setModal({ mode: "create", form: emptyForm })}>Create promotion</Button>}
      />

      <DataTable
        loading={loading}
        error={error}
        onRetry={reload}
        emptyTitle="No promotions yet"
        emptyDescription="Create a code to drive your next campaign."
        rows={promotions}
        columns={[
          { key: "code", label: "Code", render: (p) => <span className="font-mono font-medium tracking-wide">{p.code}</span> },
          { key: "value", label: "Discount", render: (p) => (p.type === "percentage" ? `${p.value}%` : `PKR ${p.value}`) },
          { key: "usage", label: "Redemptions" },
          { key: "expires_at", label: "Expires" },
          { key: "status", label: "Status", render: (p) => <StatusBadge value={p.status} /> },
          {
            key: "actions", label: "", className: "text-right",
            render: (p) => (
              <div className="flex justify-end gap-1.5">
                <button aria-label={`Edit ${p.code}`} onClick={() => setModal({ mode: "edit", form: { ...p, value: String(p.value) } })} className="rounded-lg p-2 text-zs-charcoal/60 hover:bg-zs-beige"><Pencil size={15} /></button>
                <button aria-label={`Delete ${p.code}`} onClick={() => setPendingDelete(p)} className="rounded-lg p-2 text-zs-charcoal/60 hover:bg-red-50 hover:text-zs-danger"><Trash2 size={15} /></button>
              </div>
            ),
          },
        ]}
      />

      <Modal
        open={!!modal}
        onClose={() => setModal(null)}
        title={modal?.mode === "create" ? "Create promotion" : "Edit promotion"}
        size="sm"
        footer={<><Button variant="ghost" onClick={() => setModal(null)}>Cancel</Button><Button form="promo-form" type="submit" disabled={saving}>{saving ? "Saving…" : "Save promotion"}</Button></>}
      >
        {modal && (
          <form id="promo-form" onSubmit={submit}>
            <FormField label="Promo code" htmlFor="pr-code" required>
              <TextInput data-autofocus id="pr-code" required value={modal.form.code} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, code: e.target.value.toUpperCase() } }))} />
            </FormField>
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Discount type" htmlFor="pr-type">
                <Select id="pr-type" value={modal.form.type} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, type: e.target.value } }))}>
                  <option value="percentage">Percentage</option>
                  <option value="fixed">Fixed amount (PKR)</option>
                </Select>
              </FormField>
              <FormField label="Value" htmlFor="pr-value" required>
                <TextInput id="pr-value" type="number" min="0" required value={modal.form.value} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, value: e.target.value } }))} />
              </FormField>
            </div>
            <FormField label="Expires on" htmlFor="pr-expiry">
              <TextInput id="pr-expiry" type="date" value={modal.form.expires_at} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, expires_at: e.target.value } }))} />
            </FormField>
            <FormField label="Status" htmlFor="pr-status" hint="Set automatically to inactive once the expiry date passes; use this to disable a code early.">
              <Select id="pr-status" value={modal.form.status} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, status: e.target.value } }))}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </Select>
            </FormField>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={!!pendingDelete}
        onClose={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
        title="Remove this promotion?"
        description={pendingDelete ? `"${pendingDelete.code}" will no longer be redeemable.` : ""}
        confirmLabel="Remove promotion"
      />
    </div>
  );
};