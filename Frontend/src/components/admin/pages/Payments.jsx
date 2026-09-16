import { PageHeader } from "../components/ui/PageHeader";
import { DataTable } from "../components/ui/DataTable";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useAdminResource } from "../hooks/useAdminResource";
import { getPayments } from "../api/adminService";
import { formatPrice } from "../../../utils/price";

const METHOD_LABEL = { cod: "Cash on delivery", jazzcash: "JazzCash", easypaisa: "Easypaisa" };

export const Payments = () => {
  const { data: payments, loading, error, reload } = useAdminResource(getPayments, []);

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
          { key: "status", label: "Status", render: (p) => <StatusBadge value={p.status} /> },
          { key: "amount", label: "Amount", render: (p) => <b>{formatPrice(p.amount)}</b>, className: "text-right" },
        ]}
      />

      <p className="mt-4 text-xs text-zs-charcoal/45">
        Methods shown: {Object.values(METHOD_LABEL).join(" · ")}. {/* TODO(backend): confirm final method identifiers returned by the payments API match these keys. */}
      </p>
    </div>
  );
};
