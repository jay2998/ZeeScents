import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Bell,
  ChevronDown,
  CreditCard,
  Eye,
  FileBarChart,
  Image,
  LayoutTemplate,
  Package,
  PackageSearch,
  Percent,
  RotateCcw,
  Save,
  Settings as SettingsIcon,
  ShoppingBag,
  Truck,
  Undo2,
  Users,
} from "lucide-react";
import { moveSection, resetSiteSettings, updateHero, updateSection } from "../../features/site/siteSlice";
import { products } from "../../data/products";

// Orders has its own sub-menu (all / returns / tracking); every other tab is a flat top-level entry.
const tabs = [
  { id: "overview", label: "Overview", icon: BarChart3 },
  {
    id: "orders",
    label: "Orders",
    icon: ShoppingBag,
    children: [
      { id: "orders-all", label: "All orders" },
      { id: "orders-returns", label: "Returns" },
      { id: "orders-tracking", label: "Order tracking" },
    ],
  },
  { id: "products", label: "Products", icon: Package },
  { id: "customers", label: "Customers", icon: Users },
  { id: "payments", label: "Payments", icon: CreditCard },
  { id: "shipping", label: "Shipping", icon: Truck },
  { id: "discounts", label: "Discounts", icon: Percent },
  { id: "reports", label: "Reports", icon: FileBarChart },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "website", label: "Website editor", icon: LayoutTemplate },
  { id: "settings", label: "Settings", icon: SettingsIcon },
];

const fieldClass = "w-full rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm outline-none focus:border-black/40";

// ---- Mock data (swap for real API data later) ----
const MOCK_PAYMENTS = [
  { id: "PAY-1042", orderId: "ORD-2201", method: "Visa •••• 4242", amount: 128.5, status: "paid", date: "2026-09-10" },
  { id: "PAY-1043", orderId: "ORD-2202", method: "PayPal", amount: 64.0, status: "refunded", date: "2026-09-09" },
  { id: "PAY-1044", orderId: "ORD-2203", method: "Mastercard •••• 8891", amount: 212.75, status: "pending", date: "2026-09-08" },
  { id: "PAY-1045", orderId: "ORD-2204", method: "Stripe Checkout", amount: 39.99, status: "paid", date: "2026-09-07" },
  { id: "PAY-1046", orderId: "ORD-2205", method: "Visa •••• 1187", amount: 88.2, status: "failed", date: "2026-09-06" },
];

const PAYMENT_STATUS_STYLES = {
  paid: "bg-emerald-100 text-emerald-700",
  pending: "bg-amber-100 text-amber-700",
  refunded: "bg-blue-100 text-blue-700",
  failed: "bg-red-100 text-red-700",
};

const MOCK_SHIPMENTS = [
  { id: "SHP-501", orderId: "ORD-2201", carrier: "FedEx", tracking: "784512360921", status: "delivered", eta: "2026-09-11" },
  { id: "SHP-502", orderId: "ORD-2202", carrier: "UPS", tracking: "1Z999AA10123456784", status: "in_transit", eta: "2026-09-14" },
  { id: "SHP-503", orderId: "ORD-2203", carrier: "DHL", tracking: "9312016258123", status: "processing", eta: "2026-09-16" },
  { id: "SHP-504", orderId: "ORD-2204", carrier: "USPS", tracking: "9400111899223197428490", status: "in_transit", eta: "2026-09-13" },
];

const SHIPPING_STATUS_STYLES = {
  delivered: "bg-emerald-100 text-emerald-700",
  in_transit: "bg-blue-100 text-blue-700",
  processing: "bg-amber-100 text-amber-700",
  cancelled: "bg-red-100 text-red-700",
};

const MOCK_RETURNS = [
  { id: "RET-301", orderId: "ORD-2202", reason: "Wrong scent received", status: "approved", date: "2026-09-11" },
  { id: "RET-302", orderId: "ORD-2198", reason: "Damaged bottle on arrival", status: "pending", date: "2026-09-10" },
  { id: "RET-303", orderId: "ORD-2190", reason: "No longer wanted", status: "rejected", date: "2026-09-07" },
];

const RETURN_STATUS_STYLES = {
  approved: "bg-emerald-100 text-emerald-700",
  pending: "bg-amber-100 text-amber-700",
  rejected: "bg-red-100 text-red-700",
};

const MOCK_TRACKING = [
  { orderId: "ORD-2201", carrier: "FedEx", tracking: "784512360921", steps: ["Order placed", "Packed", "Shipped", "Out for delivery", "Delivered"], currentStep: 4 },
  { orderId: "ORD-2202", carrier: "UPS", tracking: "1Z999AA10123456784", steps: ["Order placed", "Packed", "Shipped", "Out for delivery", "Delivered"], currentStep: 2 },
  { orderId: "ORD-2203", carrier: "DHL", tracking: "9312016258123", steps: ["Order placed", "Packed", "Shipped", "Out for delivery", "Delivered"], currentStep: 1 },
];

const MOCK_DISCOUNTS = [
  { code: "WELCOME10", type: "Percentage", value: "10%", usage: "142 / 500", status: "active", expires: "2026-12-31" },
  { code: "FREESHIP", type: "Free shipping", value: "—", usage: "88 / ∞", status: "active", expires: "2026-10-15" },
  { code: "SUMMER25", type: "Percentage", value: "25%", usage: "500 / 500", status: "expired", expires: "2026-08-31" },
  { code: "VIP20", type: "Fixed amount", value: "$20", usage: "12 / 100", status: "scheduled", expires: "2026-11-01" },
];

const DISCOUNT_STATUS_STYLES = {
  active: "bg-emerald-100 text-emerald-700",
  expired: "bg-red-100 text-red-700",
  scheduled: "bg-blue-100 text-blue-700",
};

const MOCK_NOTIFICATIONS = [
  { id: "N1", title: "New order placed", detail: "ORD-2205 · $88.20", time: "12m ago", read: false, type: "order" },
  { id: "N2", title: "Low stock warning", detail: "Amber Oud — 3 units left", time: "1h ago", read: false, type: "inventory" },
  { id: "N3", title: "Return requested", detail: "RET-302 on ORD-2198", time: "3h ago", read: true, type: "return" },
  { id: "N4", title: "Payment failed", detail: "PAY-1046 · Visa •••• 1187", time: "5h ago", read: true, type: "payment" },
  { id: "N5", title: "Discount code expiring soon", detail: "FREESHIP expires in 3 days", time: "1d ago", read: true, type: "discount" },
];

const REPORTS_SUMMARY = [
  { label: "Sales this month", value: "$18,420" },
  { label: "Avg. order value", value: "$62.35" },
  { label: "Return rate", value: "3.1%" },
  { label: "Conversion rate", value: "2.4%" },
];

export const AdminDashboard = () => {
  const dispatch = useDispatch();
  const orders = useSelector((state) => state.orders.orders);
  const { hero, sections } = useSelector((state) => state.site);
  const [tab, setTab] = useState("overview");
  const [ordersView, setOrdersView] = useState("orders-all");
  const [ordersMenuOpen, setOrdersMenuOpen] = useState(false);
  const [saved, setSaved] = useState(false);

  const revenue = orders.reduce((total, order) => total + (order.total || 0), 0);
  const update = (key, value) => {
    dispatch(updateHero({ [key]: value }));
    setSaved(false);
  };
  const save = () => {
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2400);
  };

  const selectTab = (id) => {
    setTab(id);
    if (id === "orders") setOrdersMenuOpen((open) => !open);
    else setOrdersMenuOpen(false);
  };

  const selectOrdersView = (id) => {
    setTab("orders");
    setOrdersView(id);
    setOrdersMenuOpen(false);
  };

  return (
    <main className="min-h-screen bg-[#f7f7f5] text-black">
      <header className="sticky top-0 z-20 flex flex-col gap-4 border-b border-black/10 bg-white/90 px-5 py-5 shadow-sm backdrop-blur-md sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-black text-sm font-semibold text-white">ZS</div>
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-black/45">ZeeScents</p>
            <h1 className="text-2xl font-semibold">Admin workspace</h1>
          </div>
        </div>
        <a href="/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border border-black/10 px-4 py-2 text-sm font-medium transition hover:border-black/30 hover:bg-black/5"><Eye size={15} /> View storefront</a>
      </header>
      <div className="flex min-h-[calc(100vh-90px)] flex-col md:flex-row">
        <aside className="flex shrink-0 flex-col gap-1 overflow-x-auto border-b border-black/10 bg-white p-3 md:sticky md:top-[81px] md:h-[calc(100vh-81px)] md:w-64 md:overflow-y-auto md:border-b-0 md:border-r">
          {tabs.map(({ id, label, icon: Icon, children }) => (
            <div key={id}>
              <button
                onClick={() => selectTab(id)}
                className={`flex w-full min-w-max items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium transition ${tab === id ? "bg-black text-white shadow-sm" : "text-black/60 hover:bg-black/5 hover:text-black"}`}
              >
                <Icon size={17} />
                <span className="flex-1">{label}</span>
                {children && <ChevronDown size={14} className={`transition-transform ${ordersMenuOpen && tab === id ? "rotate-180" : ""}`} />}
              </button>
              {children && ordersMenuOpen && tab === id && (
                <div className="ml-4 mt-1 flex flex-col gap-1 border-l border-black/10 pl-3">
                  {children.map((child) => (
                    <button
                      key={child.id}
                      onClick={() => selectOrdersView(child.id)}
                      className={`rounded-lg px-3 py-2 text-left text-sm transition ${ordersView === child.id ? "bg-black/8 font-medium text-black" : "text-black/55 hover:bg-black/5 hover:text-black"}`}
                    >
                      {child.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </aside>
        <section className="flex-1 p-5 sm:p-8">
          {tab === "overview" && <Overview orders={orders} revenue={revenue} payments={MOCK_PAYMENTS} />}
          {tab === "orders" && ordersView === "orders-all" && <Orders orders={orders} />}
          {tab === "orders" && ordersView === "orders-returns" && <Returns returns={MOCK_RETURNS} />}
          {tab === "orders" && ordersView === "orders-tracking" && <OrderTracking tracking={MOCK_TRACKING} />}
          {tab === "products" && <Products />}
          {tab === "customers" && <Customers orders={orders} />}
          {tab === "payments" && <Payments payments={MOCK_PAYMENTS} />}
          {tab === "shipping" && <Shipping shipments={MOCK_SHIPMENTS} />}
          {tab === "discounts" && <Discounts discounts={MOCK_DISCOUNTS} />}
          {tab === "reports" && <Reports />}
          {tab === "notifications" && <Notifications notifications={MOCK_NOTIFICATIONS} />}
          {tab === "website" && <div className="mx-auto max-w-5xl"><div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs uppercase tracking-[0.2em] text-black/45">Live content controls</p><h2 className="text-3xl font-semibold">Website editor</h2></div><div className="flex gap-2"><button onClick={() => dispatch(resetSiteSettings())} className="inline-flex items-center gap-2 rounded-xl border border-black/15 px-4 py-2.5 text-sm"><RotateCcw size={15} /> Reset</button><button onClick={save} className="inline-flex items-center gap-2 rounded-xl bg-black px-4 py-2.5 text-sm text-white"><Save size={15} /> {saved ? "Saved" : "Publish changes"}</button></div></div><div className="grid gap-6 lg:grid-cols-[1.25fr_.75fr]"><HeroEditor hero={hero} update={update} /><SectionManager sections={sections} dispatch={dispatch} /></div></div>}
          {tab === "settings" && <SettingsPanel />}
        </section>
      </div>
    </main>
  );
};

const Overview = ({ orders, revenue, payments }) => {
  const refunds = payments.filter((p) => p.status === "refunded").reduce((sum, p) => sum + p.amount, 0);
  return (
    <div>
      <p className="text-xs uppercase tracking-[0.2em] text-black/45">Today at a glance</p>
      <h2 className="mt-1 text-3xl font-semibold">Store overview</h2>
      <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Revenue", `$${revenue.toFixed(2)}`, BarChart3, "bg-emerald-50 text-emerald-600"],
          ["Orders", orders.length, ShoppingBag, "bg-blue-50 text-blue-600"],
          ["Products", products.length, Package, "bg-amber-50 text-amber-600"],
          ["Customers", new Set(orders.map((order) => order.contact?.email).filter(Boolean)).size, Users, "bg-purple-50 text-purple-600"],
        ].map(([label, value, Icon, chip]) => (
          <div key={label} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5 transition hover:shadow-md">
            <div className={`flex h-9 w-9 items-center justify-center rounded-full ${chip}`}><Icon size={16} /></div>
            <p className="mt-4 text-sm text-black/50">{label}</p>
            <p className="mt-1 text-3xl font-semibold">{value}</p>
          </div>
        ))}
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl bg-white p-6">
          <p className="text-sm font-medium text-black/60">Payments this period</p>
          <p className="mt-2 text-2xl font-semibold">{payments.length} transactions</p>
          <p className="mt-1 text-sm text-black/45">${refunds.toFixed(2)} refunded</p>
        </div>
        <div className="rounded-2xl border border-dashed border-black/15 bg-white p-6 text-sm text-black/55">
          Sales analytics will populate here when orders are stored in the backend.
        </div>
      </div>
    </div>
  );
};

const Orders = ({ orders }) => <div><h2 className="text-3xl font-semibold">All orders</h2><div className="mt-6 overflow-hidden rounded-2xl bg-white">{orders.length ? orders.map((order) => <div key={order.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-black/5 p-5 last:border-0"><div><p className="font-medium">{order.id}</p><p className="text-sm text-black/45">{order.contact?.email || "Guest"}</p></div><span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium">{order.status}</span><strong>${Number(order.total || 0).toFixed(2)}</strong></div>) : <p className="p-8 text-sm text-black/50">No customer orders yet.</p>}</div></div>;
const Products = () => <div><h2 className="text-3xl font-semibold">Products</h2><div className="mt-6 grid gap-3">{products.map((product) => <div key={product.slug} className="flex items-center gap-4 rounded-2xl bg-white p-4"><img src={product.img1} alt="" className="h-16 w-14 rounded-lg object-cover"/><div className="flex-1"><p className="font-medium">{product.title}</p><p className="text-sm text-black/45">{product.category}</p></div><strong>{product.price}</strong></div>)}</div></div>;
const Customers = ({ orders }) => <div><h2 className="text-3xl font-semibold">Customers</h2><div className="mt-6 rounded-2xl bg-white">{orders.length ? orders.map((order) => <div key={order.id} className="border-b border-black/5 p-5 text-sm">{order.contact?.email || "Guest checkout"}</div>) : <p className="p-8 text-sm text-black/50">Customer records will appear when the backend is connected.</p>}</div></div>;

// ---- Orders sub-views: Returns + Tracking ----
const Returns = ({ returns }) => (
  <div>
    <div className="flex items-center gap-2 text-black/45"><Undo2 size={15} /><p className="text-xs uppercase tracking-[0.2em]">Orders</p></div>
    <h2 className="text-3xl font-semibold">Returns</h2>
    <div className="mt-6 overflow-hidden rounded-2xl bg-white">
      {returns.length ? returns.map((item) => (
        <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-black/5 p-5 last:border-0">
          <div>
            <p className="font-medium">{item.id} · {item.orderId}</p>
            <p className="text-sm text-black/45">{item.reason}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-black/50">{item.date}</span>
            <span className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${RETURN_STATUS_STYLES[item.status] || "bg-black/10 text-black/60"}`}>{item.status}</span>
          </div>
        </div>
      )) : <p className="p-8 text-sm text-black/50">No return requests.</p>}
    </div>
  </div>
);

const OrderTracking = ({ tracking }) => (
  <div>
    <div className="flex items-center gap-2 text-black/45"><PackageSearch size={15} /><p className="text-xs uppercase tracking-[0.2em]">Orders</p></div>
    <h2 className="text-3xl font-semibold">Order tracking</h2>
    <div className="mt-6 grid gap-4">
      {tracking.map((item) => (
        <div key={item.orderId} className="rounded-2xl bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-medium">{item.orderId}</p>
              <p className="text-sm text-black/45">{item.carrier} — {item.tracking}</p>
            </div>
          </div>
          <div className="mt-5 flex items-center">
            {item.steps.map((step, index) => (
              <div key={step} className="flex flex-1 items-center last:flex-none">
                <div className="flex flex-col items-center gap-2">
                  <div className={`h-3 w-3 rounded-full ${index <= item.currentStep ? "bg-black" : "bg-black/15"}`} />
                  <span className={`text-center text-xs ${index <= item.currentStep ? "font-medium text-black" : "text-black/40"}`}>{step}</span>
                </div>
                {index < item.steps.length - 1 && <div className={`mx-1 h-px flex-1 ${index < item.currentStep ? "bg-black" : "bg-black/15"}`} />}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  </div>
);

// ---- Payments ----
const Payments = ({ payments }) => (
  <div>
    <p className="text-xs uppercase tracking-[0.2em] text-black/45">Transactions</p>
    <h2 className="text-3xl font-semibold">Payment history</h2>
    <div className="mt-6 overflow-x-auto rounded-2xl bg-white">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="border-b border-black/10 text-left text-xs uppercase tracking-wide text-black/40">
            <th className="p-4 font-medium">Payment</th>
            <th className="p-4 font-medium">Order</th>
            <th className="p-4 font-medium">Method</th>
            <th className="p-4 font-medium">Date</th>
            <th className="p-4 font-medium">Amount</th>
            <th className="p-4 font-medium">Status</th>
          </tr>
        </thead>
        <tbody>
          {payments.length ? payments.map((payment) => (
            <tr key={payment.id} className="border-b border-black/5 last:border-0">
              <td className="p-4 font-medium">{payment.id}</td>
              <td className="p-4 text-black/60">{payment.orderId}</td>
              <td className="p-4 text-black/60">{payment.method}</td>
              <td className="p-4 text-black/60">{payment.date}</td>
              <td className="p-4 font-medium">${payment.amount.toFixed(2)}</td>
              <td className="p-4"><span className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${PAYMENT_STATUS_STYLES[payment.status] || "bg-black/10 text-black/60"}`}>{payment.status}</span></td>
            </tr>
          )) : <tr><td colSpan={6} className="p-8 text-center text-sm text-black/50">No payments recorded yet.</td></tr>}
        </tbody>
      </table>
    </div>
  </div>
);

// ---- Shipping ----
const Shipping = ({ shipments }) => (
  <div>
    <p className="text-xs uppercase tracking-[0.2em] text-black/45">Fulfillment</p>
    <h2 className="text-3xl font-semibold">Shipping</h2>
    <div className="mt-6 grid gap-3">
      {shipments.length ? shipments.map((shipment) => (
        <div key={shipment.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-5">
          <div>
            <p className="font-medium">{shipment.id} · {shipment.orderId}</p>
            <p className="text-sm text-black/45">{shipment.carrier} — {shipment.tracking}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-black/50">ETA {shipment.eta}</span>
            <span className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${SHIPPING_STATUS_STYLES[shipment.status] || "bg-black/10 text-black/60"}`}>{shipment.status.replace("_", " ")}</span>
          </div>
        </div>
      )) : <p className="rounded-2xl bg-white p-8 text-sm text-black/50">No shipments yet.</p>}
    </div>
  </div>
);

// ---- Discounts ----
const Discounts = ({ discounts }) => (
  <div>
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-black/45">Promotions</p>
        <h2 className="text-3xl font-semibold">Discounts</h2>
      </div>
      <button className="inline-flex items-center gap-2 rounded-xl bg-black px-4 py-2.5 text-sm text-white"><Percent size={15} /> New discount</button>
    </div>
    <div className="mt-6 overflow-x-auto rounded-2xl bg-white">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="border-b border-black/10 text-left text-xs uppercase tracking-wide text-black/40">
            <th className="p-4 font-medium">Code</th>
            <th className="p-4 font-medium">Type</th>
            <th className="p-4 font-medium">Value</th>
            <th className="p-4 font-medium">Usage</th>
            <th className="p-4 font-medium">Expires</th>
            <th className="p-4 font-medium">Status</th>
          </tr>
        </thead>
        <tbody>
          {discounts.map((discount) => (
            <tr key={discount.code} className="border-b border-black/5 last:border-0">
              <td className="p-4 font-mono text-xs font-medium tracking-wide">{discount.code}</td>
              <td className="p-4 text-black/60">{discount.type}</td>
              <td className="p-4 font-medium">{discount.value}</td>
              <td className="p-4 text-black/60">{discount.usage}</td>
              <td className="p-4 text-black/60">{discount.expires}</td>
              <td className="p-4"><span className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${DISCOUNT_STATUS_STYLES[discount.status] || "bg-black/10 text-black/60"}`}>{discount.status}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

// ---- Reports ----
const Reports = () => (
  <div>
    <p className="text-xs uppercase tracking-[0.2em] text-black/45">Insights</p>
    <h2 className="text-3xl font-semibold">Reports</h2>
    <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {REPORTS_SUMMARY.map(({ label, value }) => (
        <div key={label} className="rounded-2xl bg-white p-5 shadow-sm">
          <p className="text-sm text-black/50">{label}</p>
          <p className="mt-2 text-3xl font-semibold">{value}</p>
        </div>
      ))}
    </div>
    <div className="mt-6 grid gap-4 sm:grid-cols-3">
      {["Sales report", "Inventory report", "Customer report"].map((title) => (
        <div key={title} className="rounded-2xl border border-dashed border-black/15 bg-white p-6">
          <p className="font-medium">{title}</p>
          <p className="mt-1 text-sm text-black/50">Chart & export will populate once real data is connected.</p>
        </div>
      ))}
    </div>
  </div>
);

// ---- Notifications ----
const Notifications = ({ notifications }) => (
  <div>
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-black/45">Activity</p>
        <h2 className="text-3xl font-semibold">Notifications</h2>
      </div>
      <button className="text-sm font-medium text-black/60 hover:text-black">Mark all as read</button>
    </div>
    <div className="mt-6 overflow-hidden rounded-2xl bg-white">
      {notifications.map((note) => (
        <div key={note.id} className={`flex items-start gap-3 border-b border-black/5 p-5 last:border-0 ${note.read ? "" : "bg-black/[0.02]"}`}>
          <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${note.read ? "bg-transparent" : "bg-black"}`} />
          <div className="flex-1">
            <p className="font-medium">{note.title}</p>
            <p className="text-sm text-black/45">{note.detail}</p>
          </div>
          <span className="shrink-0 text-xs text-black/40">{note.time}</span>
        </div>
      ))}
    </div>
  </div>
);

// ---- Settings ----
const SettingsPanel = () => {
  const [store, setStore] = useState({ name: "ZeeScents", email: "hello@zeescents.test", currency: "USD" });
  const [notifications, setNotifications] = useState({ orderEmails: true, lowStockAlerts: true, marketing: false });
  const [saved, setSaved] = useState(false);

  const save = () => {
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2400);
  };

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-black/45">Store configuration</p>
          <h2 className="text-3xl font-semibold">Settings</h2>
        </div>
        <button onClick={save} className="inline-flex items-center gap-2 rounded-xl bg-black px-4 py-2.5 text-sm text-white"><Save size={15} /> {saved ? "Saved" : "Save changes"}</button>
      </div>

      <div className="mt-6 rounded-2xl bg-white p-5 sm:p-6">
        <h3 className="text-lg font-semibold">General</h3>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <EditorField label="Store name" value={store.name} onChange={(value) => setStore((prev) => ({ ...prev, name: value }))} />
          <EditorField label="Support email" value={store.email} onChange={(value) => setStore((prev) => ({ ...prev, email: value }))} />
          <SelectField label="Currency" value={store.currency} options={["USD", "EUR", "GBP", "PKR"]} onChange={(value) => setStore((prev) => ({ ...prev, currency: value }))} />
        </div>
      </div>

      <div className="mt-6 rounded-2xl bg-white p-5 sm:p-6">
        <h3 className="text-lg font-semibold">Notifications</h3>
        <div className="mt-5 space-y-3">
          {[
            ["orderEmails", "Email me on new orders"],
            ["lowStockAlerts", "Alert on low stock"],
            ["marketing", "Marketing updates from ZeeScents"],
          ].map(([key, label]) => (
            <label key={key} className="flex items-center justify-between rounded-xl border border-black/8 p-3 text-sm font-medium">
              {label}
              <button type="button" onClick={() => setNotifications((prev) => ({ ...prev, [key]: !prev[key] }))} className={`h-7 w-11 rounded-full p-1 transition ${notifications[key] ? "bg-black" : "bg-black/15"}`}>
                <span className={`block h-5 w-5 rounded-full bg-white transition ${notifications[key] ? "translate-x-4" : ""}`} />
              </button>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
};

const HeroEditor = ({ hero, update }) => <div className="rounded-2xl bg-white p-5 sm:p-6"><div className="flex items-center gap-2"><Image size={17}/><h3 className="text-lg font-semibold">Home hero</h3></div><div className="mt-5 grid gap-4"><EditorField label="Badge" value={hero.badge} onChange={(value) => update("badge", value)} /><EditorField label="Heading" value={hero.heading} onChange={(value) => update("heading", value)} /><EditorField label="Description" textarea value={hero.subtext} onChange={(value) => update("subtext", value)} /><EditorField label="Image URL" value={hero.image} onChange={(value) => update("image", value)} /><div className="grid gap-4 sm:grid-cols-2"><SelectField label="Text alignment" value={hero.textAlign} options={["left", "center", "right"]} onChange={(value) => update("textAlign", value)} /><SelectField label="Image position" value={hero.imagePosition} options={["center center", "center top", "center bottom", "left center", "right center"]} onChange={(value) => update("imagePosition", value)} /></div><label className="text-sm font-medium">Overlay: {hero.overlay}%<input className="mt-2 w-full accent-black" type="range" min="0" max="90" value={hero.overlay} onChange={(event) => update("overlay", Number(event.target.value))}/></label><div className="grid gap-4 sm:grid-cols-2"><EditorField label="Primary button" value={hero.primaryLabel} onChange={(value) => update("primaryLabel", value)} /><EditorField label="Primary link" value={hero.primaryLink} onChange={(value) => update("primaryLink", value)} /></div></div></div>;
const SectionManager = ({ sections, dispatch }) => <div className="rounded-2xl bg-white p-5 sm:p-6"><div className="flex items-center gap-2"><SettingsIcon size={17}/><h3 className="text-lg font-semibold">Page sections</h3></div><p className="mt-1 text-sm text-black/50">Show, hide and reorder homepage sections.</p><div className="mt-5 space-y-2">{sections.map((section, index) => <div key={section.id} className="flex items-center gap-2 rounded-xl border border-black/8 p-3"><button onClick={() => dispatch(updateSection({ id: section.id, changes: { isVisible: !section.isVisible } }))} className={`h-7 w-11 rounded-full p-1 transition ${section.isVisible ? "bg-black" : "bg-black/15"}`}><span className={`block h-5 w-5 rounded-full bg-white transition ${section.isVisible ? "translate-x-4" : ""}`}/></button><span className="flex-1 text-sm font-medium">{section.label}</span><button disabled={!index} onClick={() => dispatch(moveSection({ id: section.id, direction: -1 }))} className="rounded p-1 disabled:opacity-20"><ArrowUp size={16}/></button><button disabled={index === sections.length - 1} onClick={() => dispatch(moveSection({ id: section.id, direction: 1 }))} className="rounded p-1 disabled:opacity-20"><ArrowDown size={16}/></button></div>)}</div></div>;
const EditorField = ({ label, value, onChange, textarea = false }) => <label className="block text-sm font-medium">{label}{textarea ? <textarea value={value} onChange={(event) => onChange(event.target.value)} className={`${fieldClass} mt-2 min-h-24 resize-y`} /> : <input value={value} onChange={(event) => onChange(event.target.value)} className={`${fieldClass} mt-2`} />}</label>;
const SelectField = ({ label, value, options, onChange }) => <label className="block text-sm font-medium">{label}<select value={value} onChange={(event) => onChange(event.target.value)} className={`${fieldClass} mt-2`}>{options.map((option) => <option key={option}>{option}</option>)}</select></label>;