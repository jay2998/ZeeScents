import { useMemo } from "react";
import { PageHeader } from "../components/ui/PageHeader";
import { DataTable } from "../components/ui/DataTable";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useAdminResource } from "../hooks/useAdminResource";
import { useToast } from "../components/ui/Toast";
import { getPayments, verifyPayment } from "../api/adminService";
import { formatPrice } from "../../../utils/price";
import { resolveImg } from "../../../utils/resolveImg";

const METHOD_LABEL = { cod: "Cash on delivery", jazzcash: "JazzCash", easypaisa: "Easypaisa" };

export const Payments = () => {
  const { data: payments, loading, error, reload, setData } = useAdminResource(getPayments, []);
  const { push } = useToast();

  const totalAmount = useMemo(() => (payments || []).reduce((sum, p) => sum + Number(p.amount || 0), 0), [payments]);

  const decide = async (payment, approve) => {
    try {
      await verifyPayment(payment.id, approve);
      setData((prev) => prev.map((p) => (p.id === payment.id ? { ...p, status: approve ? "paid" : "failed" } : p)));
      push(approve ? `Payment #${payment.id} confirmed.` : `Payment #${payment.id} marked failed.`, approve ? "success" : "error");
    } catch {
      push("Couldn't update this payment.", "error");
    }
  };

  return (
    <div>
      <PageHeader title="Payments" description="Every transaction across cash on delivery, JazzCash and Easypaisa." />

      <DataTable
        loading={loading}
        error={error}
        onRetry={reload}
        emptyTitle="No payments recorded"
        rows={payments}
        columns={[
          { key: "id", label: "Payment", render: (p) => <span className="font-medium">#{p.id}</span> },
          { key: "order_id", label: "Order", render: (p) => `#${p.order_id}` },
          { key: "email", label: "Customer" },
          { key: "method", label: "Method", render: (p) => <StatusBadge value={p.method} /> },
          { key: "transaction_id", label: "Transaction ID", render: (p) => p.transaction_id ? <span className="font-mono text-xs">{p.transaction_id}</span> : <span className="text-zs-charcoal/30">—</span> },
          { key: "receipt", label: "Receipt", render: (p) => p.receipt_path ? <a href={resolveImg(p.receipt_path)} target="_blank" rel="noreferrer" className="text-xs font-medium text-zs-gold underline">View</a> : <span className="text-zs-charcoal/30">—</span> },
          { key: "status", label: "Status", render: (p) => <StatusBadge value={p.status} /> },
          { key: "amount", label: "Amount", render: (p) => <b>{formatPrice(p.amount)}</b>, className: "text-right" },
          { key: "actions", label: "", render: (p) => p.status === "submitted" ? (
            <div className="flex justify-end gap-2">
              <button onClick={() => decide(p, true)} className="rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700">Confirm</button>
              <button onClick={() => decide(p, false)} className="rounded-full border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50">Reject</button>
            </div>
          ) : null, className: "text-right" },
        ]}
      />

      {!loading && !error && payments?.length > 0 && (
        <div className="mt-3 flex items-center justify-between rounded-2xl border border-zs-beigeLine bg-white px-5 py-3.5 text-sm">
          <span className="text-zs-charcoal/60">
            {payments.length} payment{payments.length === 1 ? "" : "s"}
          </span>
          <span className="font-medium text-zs-charcoal">
            Total: <b className="zs-display">{formatPrice(totalAmount)}</b>
          </span>
        </div>
      )}

      <p className="mt-4 text-xs text-zs-charcoal/45">
        Methods shown: {Object.values(METHOD_LABEL).join(" · ")}. JazzCash/Easypaisa orders show as "Submitted" once the customer sends the transfer and enters a transaction ID — confirm here once you've checked it landed in your account.
      </p>
    </div>
  );
};
