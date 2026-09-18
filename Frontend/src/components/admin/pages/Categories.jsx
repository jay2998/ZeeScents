import { useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { PageHeader } from "../components/ui/PageHeader";
import { DataTable } from "../components/ui/DataTable";
import { Button } from "../components/ui/Button";
import { Modal } from "../components/ui/Modal";
import { ConfirmModal } from "../components/ui/ConfirmModal";
import { FormField, TextInput, TextArea } from "../components/ui/FormField";
import { useAdminResource } from "../hooks/useAdminResource";
import { useToast } from "../components/ui/Toast";
import { getCategories, saveCategory, deleteCategory } from "../api/adminService";

const emptyForm = { name: "", description: "" };

export const Categories = () => {
  const { data: categories, loading, error, reload, setData } = useAdminResource(getCategories, []);
  const { push } = useToast();
  const [modal, setModal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await saveCategory(modal.form);
      setData((prev) => {
        const exists = prev?.some((c) => c.id === saved.id);
        return exists ? prev.map((c) => (c.id === saved.id ? { ...c, ...saved } : c)) : [{ product_count: 0, ...saved }, ...(prev || [])];
      });
      push(modal.mode === "create" ? "Category created." : "Category updated.", "success");
      setModal(null);
    } catch {
      push("Couldn't save this category.", "error");
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    try {
      await deleteCategory(pendingDelete.id);
      setData((prev) => prev.filter((c) => c.id !== pendingDelete.id));
      push("Category deleted.", "success");
    } catch {
      push("Couldn't delete this category.", "error");
    } finally {
      setPendingDelete(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Categories"
        description="Group your fragrances so customers can browse with intent."
        actions={<Button icon={Plus} onClick={() => setModal({ mode: "create", form: emptyForm })}>Add category</Button>}
      />

      <DataTable
        loading={loading} error={error} onRetry={reload} rows={categories || []}
        emptyTitle="No categories yet" emptyDescription="Create your first category to start organizing products."
        columns={[
          { key: "name", label: "Category", render: (c) => <span className="font-medium text-zs-charcoal">{c.name}</span> },
          { key: "slug", label: "Slug", render: (c) => <span className="text-zs-charcoal/55">{c.slug}</span> },
          { key: "description", label: "Description", render: (c) => <span className="line-clamp-2 text-zs-charcoal/65">{c.description || "—"}</span> },
          { key: "product_count", label: "Products", className: "text-right", render: (c) => <span className="tabular-nums">{c.product_count || 0}</span> },
          { key: "actions", label: "", className: "text-right", render: (c) => <div className="flex justify-end gap-1"><button aria-label={`Edit ${c.name}`} onClick={() => setModal({ mode: "edit", form: c })} className="rounded-lg p-2 hover:bg-zs-gold/10 hover:text-zs-gold"><Pencil size={15}/></button><button aria-label={`Delete ${c.name}`} onClick={() => setPendingDelete(c)} className="rounded-lg p-2 hover:bg-red-50 hover:text-zs-danger"><Trash2 size={15}/></button></div> },
        ]}
      />

      <Modal
        open={!!modal}
        onClose={() => setModal(null)}
        title={modal?.mode === "create" ? "Add category" : "Edit category"}
        size="sm"
        footer={<><Button variant="ghost" onClick={() => setModal(null)}>Cancel</Button><Button form="category-form" type="submit" disabled={saving}>{saving ? "Saving…" : "Save category"}</Button></>}
      >
        {modal && (
          <form id="category-form" onSubmit={submit}>
            <FormField label="Category name" htmlFor="c-name" required>
              <TextInput data-autofocus id="c-name" required value={modal.form.name} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, name: e.target.value } }))} />
            </FormField>
            <FormField label="Description" htmlFor="c-desc">
              <TextArea id="c-desc" value={modal.form.description} onChange={(e) => setModal((m) => ({ ...m, form: { ...m.form, description: e.target.value } }))} />
            </FormField>
          </form>
        )}
      </Modal>

      <ConfirmModal
        open={!!pendingDelete}
        onClose={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
        title="Delete this category?"
        description={pendingDelete ? `Products in "${pendingDelete.name}" will need to be reassigned.` : ""}
        confirmLabel="Delete category"
      />
    </div>
  );
};
