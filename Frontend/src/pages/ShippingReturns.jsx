import { Truck, RotateCcw, Clock, Globe } from "lucide-react";
import PageHeader from "../components/layout/PageHeader";
import { useSelector } from "react-redux";
import { formatPrice } from "../utils/price";

const RETURN_STEPS = [
  { title: "Request a return", desc: "Contact us with your order number within 30 days of delivery." },
  { title: "Pack your item", desc: "Keep the fragrance unused and in its original, sealed packaging." },
  { title: "Ship it back", desc: "We'll confirm the return and share how to send it back." },
  { title: "Get refunded", desc: "Refunds are issued to your original payment method within 5–7 business days of receipt." },
];

const ShippingReturns = () => {
  // Rates come from admin → Settings → Shipping, the same values checkout charges.
  const shipping = useSelector((state) => state.site?.storeInfo?.shipping) || {};
  const flatRate = Number(shipping.flatRate ?? 200);
  const threshold = Number(shipping.freeThreshold ?? 0);
  const tiers = [
    {
      label: "Standard delivery",
      time: "5–7 business days",
      cost: threshold > 0
        ? `Free over ${formatPrice(threshold)}, otherwise ${formatPrice(flatRate)}`
        : `Flat ${formatPrice(flatRate)}`,
    },
  ];

  return (
    <section className="page-section min-h-screen bg-white">
      <div className="page-inner">
        <PageHeader
          eyebrow="Support"
          breadcrumbs={[{ label: "Shipping & returns" }]}
          title="Shipping & Returns"
          subtitle="Clear, simple policies — because good service is part of good design."
        />

        {/* Shipping */}
        <div className="mb-16">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-black text-white">
              <Truck size={18} />
            </div>
            <h2 className="text-xl font-semibold text-black">Shipping</h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {tiers.map((tier) => (
              <div key={tier.label} className="rounded-2xl bg-[#f8f8f8] p-6">
                <p className="font-medium text-black">{tier.label}</p>
                <p className="mt-2 flex items-center gap-1.5 text-sm text-black/60">
                  <Clock size={14} /> {tier.time}
                </p>
                <p className="mt-1 text-sm text-black/60">{tier.cost}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 flex items-start gap-3 rounded-2xl border border-black/10 p-5">
            <Globe size={18} className="mt-0.5 shrink-0 text-black/50" />
            <p className="text-sm text-black/60">
              We currently deliver within Pakistan. Delivery estimates begin from the day
              your order is confirmed, not the day it's placed, and orders placed on weekends or holidays
              are processed the next business day.
            </p>
          </div>
        </div>

        {/* Returns */}
        <div>
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-black text-white">
              <RotateCcw size={18} />
            </div>
            <h2 className="text-xl font-semibold text-black">Returns</h2>
          </div>

          <p className="mb-6 max-w-2xl text-sm leading-relaxed text-black/60">
            We want you to love what you ordered. If something isn't right, you have 30 days from the date
            of delivery to return it for a full refund, provided the fragrance is unused and in its original,
            sealed packaging.
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {RETURN_STEPS.map((step, i) => (
              <div key={step.title} className="flex gap-4 rounded-2xl bg-[#f8f8f8] p-5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-black text-sm font-semibold text-white">
                  {i + 1}
                </div>
                <div>
                  <p className="font-medium text-black">{step.title}</p>
                  <p className="mt-1 text-sm text-black/60">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default ShippingReturns;
