import { useNavigate } from "react-router-dom";
import { BarChart3, ShoppingBag, Package, Users, Plus, Tags, Percent } from "lucide-react";
import { PageHeader } from "../components/ui/PageHeader";
import { StatCard } from "../components/ui/StatCard";
import { DataTable } from "../components/ui/DataTable";
import { StatusBadge } from "../components/ui/StatusBadge";
import { Button } from "../components/ui/Button";
import { useAdminResource } from "../hooks/useAdminResource";
import { getOverview } from "../api/adminService";
import { formatPrice } from "../../../utils/price";

export const Overview = () => {
  const navigate = useNavigate();
  const { data, loading, error, reload } = useAdminResource(getOverview, []);
  const orders = data?.orders || [];
  const revenue = orders.reduce((sum, o) => sum + Number(o.total_amount || 0), 0);
  const trend = data?.salesTrend || [];
  const maxTrend = Math.max(...trend, 1);

  return (
    <div>
      <PageHeader
        title="Sales overview"
        description="A snapshot of ZeeScents' performance across orders, catalog and customers."
        actions={
          <>
            <Button variant="secondary" icon={Plus} onClick={() => navigate("products")}>Add product</Button>
            <Button variant="primary" icon={Percent} onClick={() => navigate("promotions")}>New promotion</Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Revenue" value={formatPrice(revenue)} icon={BarChart3} trend={8.4} tone="primary" />
        <StatCard label="Orders" value={orders.length} icon={ShoppingBag} trend={3.1} />
        <StatCard label="Products" value={data?.products?.length ?? "—"} icon={Package} />
        <StatCard label="Customers" value={data?.customers?.length ?? "—"} icon={Users} trend={-1.2} />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-5">
        <section className="rounded-3xl border border-zs-beigeLine bg-white p-6 shadow-sm lg:col-span-3">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="zs-display text-lg font-bold text-zs-charcoal">Sales trend</h2>
              <p className="text-xs text-zs-charcoal/45">Last 12 months · placeholder data</p>
            </div>
            {/* TODO(backend): swap for a real chart (e.g. recharts) once a sales-by-month endpoint exists. */}
          </div>
          <div className="flex h-44 items-end gap-2.5">
            {trend.map((v, i) => (
              <div
                key={i}
                className="flex-1 rounded-t-xl bg-zs-primary/85 transition-all hover:bg-zs-primary"
                style={{ height: `${(v / maxTrend) * 100}%` }}
              />
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-zs-beigeLine bg-white p-6 shadow-sm lg:col-span-2">
          <h2 className="zs-display text-lg font-bold text-zs-charcoal">Quick actions</h2>
          <div className="mt-4 flex flex-col gap-2.5">
            <QuickAction icon={Plus} label="Add a new product" onClick={() => navigate("products")} />
            <QuickAction icon={Tags} label="Create a category" onClick={() => navigate("categories")} />
            <QuickAction icon={Percent} label="Launch a promotion" onClick={() => navigate("promotions")} />
            <QuickAction icon={ShoppingBag} label="Review pending orders" onClick={() => navigate("orders")} />
          </div>
        </section>
      </div>

      <section className="mt-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="zs-display text-lg font-bold text-zs-charcoal">Recent orders</h2>
          <button onClick={() => navigate("orders")} className="text-sm font-semibold text-zs-primary hover:underline">View all</button>
        </div>
        <DataTable
          loading={loading}
          error={error}
          onRetry={reload}
          emptyTitle="No orders yet"
          emptyDescription="Orders placed by customers will show up here."
          rows={orders.slice(0, 5)}
          columns={[
            { key: "id", label: "Order", render: (o) => <span className="font-semibold">#{o.id}</span> },
            { key: "email", label: "Customer", render: (o) => o.email || "Guest" },
            { key: "status", label: "Status", render: (o) => <StatusBadge value={o.status} /> },
            { key: "total_amount", label: "Total", render: (o) => <b>{formatPrice(o.total_amount)}</b>, className: "text-right" },
          ]}
        />
      </section>
    </div>
  );
};

const QuickAction = ({ icon: Icon, label, onClick }) => (
  <button onClick={onClick} className="flex items-center gap-3 rounded-2xl border border-zs-beigeLine px-4 py-3.5 text-left text-sm font-medium text-zs-charcoal hover:border-zs-primary/40 hover:bg-zs-primary-soft/40">
    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-zs-primary-soft text-zs-primary"><Icon size={16} /></span>
    {label}
  </button>
);