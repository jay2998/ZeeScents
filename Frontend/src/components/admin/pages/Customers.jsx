import { useMemo, useState } from "react";
import { Mail } from "lucide-react";
import { PageHeader } from "../components/ui/PageHeader";
import { DataTable } from "../components/ui/DataTable";
import { SearchInput } from "../components/ui/SearchInput";
import { useAdminResource } from "../hooks/useAdminResource";
import { getCustomers } from "../api/adminService";
import { formatPrice } from "../../../utils/price";
import { Modal } from "../components/ui/Modal";

export const Customers = () => {
  const { data: customers, loading, error, reload } = useAdminResource(getCustomers, []);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);

  const filtered = useMemo(() => {
    return (customers || []).filter((c) => {
      const name = `${c.first_name} ${c.last_name}`.toLowerCase();
      return !query || name.includes(query.toLowerCase()) || c.email.toLowerCase().includes(query.toLowerCase());
    });
  }, [customers, query]);

  return (
    <div>
      <PageHeader title="Customers" description="See who's buying, how often, and how much they've spent." />

      <div className="mb-5">
        <SearchInput value={query} onChange={setQuery} placeholder="Search by name or email…" label="Search customers" />
      </div>

      <DataTable
        loading={loading}
        error={error}
        onRetry={reload}
        emptyTitle="No customers found"
        rows={filtered}
        onRowClick={setSelected}
        columns={[
          { key: "name", label: "Customer", render: (c) => <span className="font-medium">{c.first_name} {c.last_name}</span> },
          { key: "email", label: "Email" },
          { key: "order_count", label: "Orders" },
          { key: "joined_at", label: "Joined" },
          { key: "total_spent", label: "Lifetime spend", render: (c) => <b>{formatPrice(c.total_spent)}</b>, className: "text-right" },
        ]}
      />

      <Modal open={!!selected} onClose={() => setSelected(null)} title="Customer details" size="sm">
        {selected && (
          <div>
            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-zs-charcoal text-sm font-medium text-white">
                {selected.first_name[0]}{selected.last_name[0]}
              </span>
              <div>
                <p className="font-medium text-zs-charcoal">{selected.first_name} {selected.last_name}</p>
                <p className="flex items-center gap-1.5 text-sm text-zs-charcoal/55"><Mail size={13} /> {selected.email}</p>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-3 rounded-xl bg-zs-beige/40 p-4 text-sm">
              <div><dt className="text-zs-charcoal/50">Orders placed</dt><dd className="font-medium">{selected.order_count}</dd></div>
              <div><dt className="text-zs-charcoal/50">Lifetime spend</dt><dd className="font-medium">{formatPrice(selected.total_spent)}</dd></div>
              <div><dt className="text-zs-charcoal/50">Customer since</dt><dd className="font-medium">{selected.joined_at}</dd></div>
            </dl>
            {/* TODO(backend): list this customer's recent orders once GET /admin/customers/:id/orders exists. */}
          </div>
        )}
      </Modal>
    </div>
  );
};
