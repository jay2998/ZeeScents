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
import { resolveImg } from "../../../utils/resolveImg";

export const Overview = () => {
  const navigate = useNavigate();
  const { data, loading, error, reload } = useAdminResource(getOverview, []);
  const orders = data?.orders || [];
  const revenue = orders.reduce((sum, o) => sum + Number(o.total_amount || 0), 0);
  const trend = data?.salesTrend || [];
  const trendValues = trend.map((point) => Number(point.revenue || 0));
  const maxTrend = Math.max(...trendValues, 1);
  const topProducts = data?.topProducts || [];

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
              <p className="text-xs text-zs-charcoal/45">Last 30 days</p>
            </div>
          </div>
          {!loading && trend.length === 0 ? (
            <p className="flex h-44 items-center justify-center text-sm text-zs-charcoal/40">No sales in this period yet.</p>
          ) : (
            <div className="flex h-44 items-end gap-2.5">
              {trend.map((point, i) => (
                <div
                  key={point.date || i}
                  title={`${point.date}: ${formatPrice(point.revenue)} (${point.orders} orders)`}
                  className="flex-1 rounded-t-xl bg-zs-primary/85 transition-all hover:bg-zs-primary"
                  style={{ height: `${(Number(point.revenue || 0) / maxTrend) * 100}%` }}
                />
              ))}
            </div>
          )}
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

      <section className="mt-6 rounded-3xl border border-zs-beigeLine bg-white p-6 shadow-sm">
        <h2 className="zs-display mb-4 text-lg font-bold text-zs-charcoal">Top products</h2>
        {!loading && topProducts.length === 0 ? (
          <p className="text-sm text-zs-charcoal/40">No sales yet.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {topProducts.map((product) => (
              <div key={product.id} className="flex items-center gap-3.5 rounded-2xl border border-zs-beigeLine px-3.5 py-3">
                <span className="h-11 w-11 flex-shrink-0 overflow-hidden rounded-xl bg-zs-beige">
                  {product.image_url ? (
                    <img src={resolveImg(product.image_url)} alt={product.name} className="h-full w-full object-cover" />
                  ) : null}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-zs-charcoal">{product.name}</p>
                  <p className="text-xs text-zs-charcoal/45">{product.units_sold} units sold</p>
                </div>
                <p className="flex-shrink-0 text-sm font-semibold text-zs-charcoal">{formatPrice(product.revenue)}</p>
              </div>
            ))}
          </div>
        )}
      </section>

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