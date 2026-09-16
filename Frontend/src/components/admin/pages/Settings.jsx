import { useEffect, useState } from "react";
import { PageHeader } from "../components/ui/PageHeader";
import { FormField, TextInput } from "../components/ui/FormField";
import { Button } from "../components/ui/Button";
import { useToast } from "../components/ui/Toast";
import { getSettings, saveSettings } from "../api/adminService";
import { getProfileRequest, updateProfileRequest, changePasswordRequest } from "../../../api/user/userApi";

const SectionCard = ({ title, description, children, onSubmit, saving }) => (
  <form onSubmit={onSubmit} className="rounded-2xl border border-zs-beigeLine bg-white p-6 shadow-zs">
    <h2 className="zs-display text-lg font-semibold text-zs-charcoal">{title}</h2>
    {description ? <p className="mt-1 text-sm text-zs-charcoal/55">{description}</p> : null}
    <div className="mt-5">{children}</div>
    <div className="mt-5 flex justify-end border-t border-zs-beigeLine pt-4">
      <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save changes"}</Button>
    </div>
  </form>
);

const Toggle = ({ label, checked, onChange }) => (
  <label className="flex items-center justify-between rounded-xl border border-zs-beigeLine px-4 py-3">
    <span className="text-sm text-zs-charcoal">{label}</span>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={"relative h-6 w-11 rounded-full transition-colors " + (checked ? "bg-zs-gold" : "bg-zs-beigeLine")}
    >
      <span className={"absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform " + (checked ? "translate-x-5" : "translate-x-0.5")} />
    </button>
  </label>
);

export const Settings = () => {
  const { push } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState("");
  const [form, setForm] = useState(null);

  const [profile, setProfile] = useState(null);
  const [profileSaving, setProfileSaving] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [passwordSaving, setPasswordSaving] = useState(false);

  useEffect(() => {
    getSettings().then((s) => { setForm(s); setLoading(false); }); // TODO(backend): GET /admin/settings
    getProfileRequest().then((res) => setProfile(res.user)).catch(() => {});
  }, []);

  const save = (section) => async (e) => {
    e.preventDefault();
    setSaving(section);
    try {
      await saveSettings(section, form[section]); // TODO(backend): PATCH /admin/settings/:section
      push("Settings saved.", "success");
    } catch {
      push("Couldn't save settings.", "error");
    } finally {
      setSaving("");
    }
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    setProfileSaving(true);
    try {
      const res = await updateProfileRequest({ firstName: profile.firstName, lastName: profile.lastName, email: profile.email });
      setProfile(res.user);
      push("Account details updated.", "success");
    } catch (err) {
      push(err.response?.data?.message || "Couldn't update account details.", "error");
    } finally {
      setProfileSaving(false);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      push("New password and confirmation don't match.", "error");
      return;
    }
    if (passwordForm.newPassword.length < 8) {
      push("New password must be at least 8 characters.", "error");
      return;
    }
    setPasswordSaving(true);
    try {
      await changePasswordRequest({ currentPassword: passwordForm.currentPassword, newPassword: passwordForm.newPassword });
      push("Password changed.", "success");
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (err) {
      push(err.response?.data?.message || "Couldn't change password.", "error");
    } finally {
      setPasswordSaving(false);
    }
  };

  const update = (section, key, value) => setForm((f) => ({ ...f, [section]: { ...f[section], [key]: value } }));

  if (loading || !form) {
    return (
      <div>
        <PageHeader title="Settings" description="Store details, shipping, tax, payment accounts and notifications." />
        <div className="space-y-4">{[...Array(3)].map((_, i) => <div key={i} className="h-48 animate-pulse rounded-2xl bg-zs-beige" />)}</div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Settings" description="Store details, shipping, tax, payment accounts and notifications." />

      <div className="grid gap-5 xl:grid-cols-2">
        <SectionCard title="Account & credentials" description="Your own admin login — name, email, and password." onSubmit={saveProfile} saving={profileSaving}>
          {profile ? (
            <>
              <div className="grid grid-cols-2 gap-4">
                <FormField label="First name" htmlFor="p-first" required>
                  <TextInput id="p-first" required value={profile.firstName || ""} onChange={(e) => setProfile((p) => ({ ...p, firstName: e.target.value }))} />
                </FormField>
                <FormField label="Last name" htmlFor="p-last" required>
                  <TextInput id="p-last" required value={profile.lastName || ""} onChange={(e) => setProfile((p) => ({ ...p, lastName: e.target.value }))} />
                </FormField>
              </div>
              <FormField label="Login email" htmlFor="p-email" hint="Used to sign in to this admin panel." required>
                <TextInput id="p-email" type="email" required value={profile.email || ""} onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))} />
              </FormField>
            </>
          ) : (
            <div className="h-24 animate-pulse rounded-xl bg-zs-beige" />
          )}
        </SectionCard>

        <SectionCard title="Change password" description="Requires your current password to confirm it's you." onSubmit={savePassword} saving={passwordSaving}>
          <FormField label="Current password" htmlFor="pw-current" required>
            <TextInput id="pw-current" type="password" required value={passwordForm.currentPassword} onChange={(e) => setPasswordForm((f) => ({ ...f, currentPassword: e.target.value }))} />
          </FormField>
          <FormField label="New password" htmlFor="pw-new" hint="At least 8 characters." required>
            <TextInput id="pw-new" type="password" required value={passwordForm.newPassword} onChange={(e) => setPasswordForm((f) => ({ ...f, newPassword: e.target.value }))} />
          </FormField>
          <FormField label="Confirm new password" htmlFor="pw-confirm" required>
            <TextInput id="pw-confirm" type="password" required value={passwordForm.confirmPassword} onChange={(e) => setPasswordForm((f) => ({ ...f, confirmPassword: e.target.value }))} />
          </FormField>
        </SectionCard>

        <SectionCard title="Store details" description='Shown on invoices, order emails, and the public Contact page ("Visit Us").' onSubmit={save("store")} saving={saving === "store"}>
          <FormField label="Store name" htmlFor="s-name" required>
            <TextInput id="s-name" required value={form.store.name} onChange={(e) => update("store", "name", e.target.value)} />
          </FormField>
          <FormField label="Support email" htmlFor="s-email" required>
            <TextInput id="s-email" type="email" required value={form.store.supportEmail} onChange={(e) => update("store", "supportEmail", e.target.value)} />
          </FormField>
          <FormField label="Phone" htmlFor="s-phone">
            <TextInput id="s-phone" value={form.store.phone} onChange={(e) => update("store", "phone", e.target.value)} />
          </FormField>
          <FormField label="Address" htmlFor="s-address">
            <TextInput id="s-address" value={form.store.address} onChange={(e) => update("store", "address", e.target.value)} />
          </FormField>
        </SectionCard>

        <SectionCard title="Shipping" description="Flat-rate delivery and free-shipping threshold." onSubmit={save("shipping")} saving={saving === "shipping"}>
          <FormField label="Flat shipping rate (PKR)" htmlFor="sh-rate">
            <TextInput id="sh-rate" type="number" min="0" value={form.shipping.flatRate} onChange={(e) => update("shipping", "flatRate", Number(e.target.value))} />
          </FormField>
          <FormField label="Free shipping over (PKR)" htmlFor="sh-threshold" hint="Set to 0 to disable free shipping.">
            <TextInput id="sh-threshold" type="number" min="0" value={form.shipping.freeThreshold} onChange={(e) => update("shipping", "freeThreshold", Number(e.target.value))} />
          </FormField>
          <Toggle label="Allow cash on delivery" checked={form.shipping.codEnabled} onChange={(v) => update("shipping", "codEnabled", v)} />
        </SectionCard>

        <SectionCard title="Payment accounts" description="Your JazzCash/Easypaisa numbers, shown to customers at checkout so they know where to send transfers." onSubmit={save("payment")} saving={saving === "payment"}>
          <p className="mb-1 text-xs font-medium uppercase tracking-wide text-zs-charcoal/45">JazzCash</p>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Phone number" htmlFor="pay-jc-number">
              <TextInput id="pay-jc-number" placeholder="03xx-xxxxxxx" value={form.payment.jazzcash.number} onChange={(e) => setForm((f) => ({ ...f, payment: { ...f.payment, jazzcash: { ...f.payment.jazzcash, number: e.target.value } } }))} />
            </FormField>
            <FormField label="Account title" htmlFor="pay-jc-name">
              <TextInput id="pay-jc-name" placeholder="Business or owner name" value={form.payment.jazzcash.name} onChange={(e) => setForm((f) => ({ ...f, payment: { ...f.payment, jazzcash: { ...f.payment.jazzcash, name: e.target.value } } }))} />
            </FormField>
          </div>
          <p className="mb-1 mt-4 text-xs font-medium uppercase tracking-wide text-zs-charcoal/45">Easypaisa</p>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Phone number" htmlFor="pay-ep-number">
              <TextInput id="pay-ep-number" placeholder="03xx-xxxxxxx" value={form.payment.easypaisa.number} onChange={(e) => setForm((f) => ({ ...f, payment: { ...f.payment, easypaisa: { ...f.payment.easypaisa, number: e.target.value } } }))} />
            </FormField>
            <FormField label="Account title" htmlFor="pay-ep-name">
              <TextInput id="pay-ep-name" placeholder="Business or owner name" value={form.payment.easypaisa.name} onChange={(e) => setForm((f) => ({ ...f, payment: { ...f.payment, easypaisa: { ...f.payment.easypaisa, name: e.target.value } } }))} />
            </FormField>
          </div>
          <p className="mt-3 text-xs text-zs-charcoal/45">Leave a method's number blank to hide it from checkout — only Cash on Delivery and configured methods are offered to customers.</p>
        </SectionCard>

        <SectionCard title="Tax" description="Applied at checkout across all orders." onSubmit={save("tax")} saving={saving === "tax"}>
          <FormField label="Tax rate (%)" htmlFor="t-percent">
            <TextInput id="t-percent" type="number" min="0" step="0.1" value={form.tax.taxPercent} onChange={(e) => update("tax", "taxPercent", Number(e.target.value))} />
          </FormField>
          <Toggle label="Prices are tax-inclusive" checked={form.tax.taxInclusive} onChange={(v) => update("tax", "taxInclusive", v)} />
        </SectionCard>

        <SectionCard title="Notifications" description="Control which emails your team receives." onSubmit={save("notifications")} saving={saving === "notifications"}>
          <div className="space-y-3">
            <Toggle label="New order emails" checked={form.notifications.orderEmails} onChange={(v) => update("notifications", "orderEmails", v)} />
            <Toggle label="Low stock alerts" checked={form.notifications.lowStockAlerts} onChange={(v) => update("notifications", "lowStockAlerts", v)} />
            <Toggle label="Marketing performance emails" checked={form.notifications.marketingEmails} onChange={(v) => update("notifications", "marketingEmails", v)} />
          </div>
        </SectionCard>
      </div>
    </div>
  );
};
