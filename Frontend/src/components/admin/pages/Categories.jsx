import { useState } from "react";
import { Plus, Pencil, Trash2, Tags } from "lucide-react";
import { PageHeader } from "../components/ui/PageHeader";
import { EmptyState } from "../components/ui/EmptyState";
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
      const saved = await saveCategory(modal.form); // TODO(backend): POST/PATCH /admin/categories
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
      await deleteCategory(pendingDelete.id); // TODO(backend): DELETE /admin/categories/:id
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

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[...Array(3)].map((_, i) => <div key={i} className="h-32 animate-pulse rounded-2xl bg-zs-beige" />)}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
          {error} <button onClick={reload} className="ml-2 font-medium underline">Try again</button>
        </div>
      ) : !categories?.length ? (
        <EmptyState icon={Tags} title="No categories yet" description="Create your first category to start organizing products." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {categories.map((c) => (
            <div key={c.id} className="rounded-2xl border border-zs-beigeLine bg-white p-5 shadow-zs">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="zs-display text-lg font-semibold text-zs-charcoal">{c.name}</h3>
                  <p className="mt-1 text-sm text-zs-charcoal/55">{c.description}</p>
                </div>
                <span className="rounded-full bg-zs-beige px-2.5 py-1 text-xs font-medium text-zs-charcoal/70">{c.product_count} items</span>
              </div>
              <div className="mt-4 flex gap-2 border-t border-zs-beigeLine pt-3.5">
                <button onClick={() => setModal({ mode: "edit", form: c })} className="inline-flex items-center gap-1.5 text-sm font-medium text-zs-charcoal/70 hover:text-zs-gold"><Pencil size={14} /> Edit</button>
                <button onClick={() => setPendingDelete(c)} className="inline-flex items-center gap-1.5 text-sm font-medium text-zs-charcoal/70 hover:text-zs-danger"><Trash2 size={14} /> Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}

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
