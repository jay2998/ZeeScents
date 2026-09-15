import { useState } from "react";
import { useSelector } from "react-redux";
import HeroSection from "../components/sections/HeroSection";
import SampleProduct from "../components/SampleProduct";
import { Leaf, RotateCcw, ShieldCheck, Truck } from "lucide-react";

const CATEGORIES = ["All Products", "Woody & Oud", "Fresh & Citrus", "Floral", "Amber & Vanilla"];
const hero01 = "https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=2200&q=90";

const TRUST = [
  { icon: <Truck size={22} strokeWidth={1.5} />, title: "Free Shipping", desc: "On all orders over $150" },
  { icon: <RotateCcw size={22} strokeWidth={1.5} />, title: "Easy Returns", desc: "30-day hassle-free returns" },
  { icon: <Leaf size={22} strokeWidth={1.5} />, title: "Sustainably Made", desc: "Authentic, carefully sourced ingredients" },
  { icon: <ShieldCheck size={22} strokeWidth={1.5} />, title: "Secure Checkout", desc: "SSL encrypted payments" },
];

const Shops = () => {
  const ALL_PRODUCTS = useSelector((state) => state.products?.items) || [];
  const loading = useSelector((state) => state.products.loading);
  const [active, setActive] = useState("All Products");
  const [query, setQuery] = useState("");

  const filtered = ALL_PRODUCTS.filter((product) => {
    const categoryName = product.category_name || product.category || "";
    const productName = product.name || product.title || "";
    const matchesCategory = active === "All Products" || categoryName === active;
    const matchesQuery = productName.toLowerCase().includes(query.toLowerCase());
    return matchesCategory && matchesQuery;
  });

  return (
    <div>
      <HeroSection
        mode="shop"
        image={hero01}
        badge={{ label: "Shop", text: "Curated for you" }}
        heading="Find your signature scent"
        subtext="Browse our latest fragrances and timeless favourites"
        primaryLabel="New Arrivals"
        secondaryLabel="Best Sellers"
      />

      <section className="bg-white px-4 py-14 sm:px-8 md:px-12 lg:px-20 xl:px-28">
        <div className="mx-auto max-w-6xl flex flex-col gap-10">

          {/* Search + Filters */}
          <div className="flex flex-col gap-4">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search fragrances..."
              className="w-full max-w-md rounded-full border border-black/10 px-5 py-3 text-sm text-black outline-none focus:border-black/30"
            />
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setActive(cat)}
                  className={`rounded-full border px-4 py-1.5 text-sm transition ${active === cat ? "bg-black text-white border-black" : "border-black/20 text-black/60 hover:border-black/50"}`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Products Grid */}
          {loading ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[1,2,3,4,5,6].map(i => (
                <div key={i} className="aspect-4/5 animate-pulse rounded-2xl bg-gray-200" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-center text-black/50 py-20">No products found.</p>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((product) => (
                <SampleProduct key={product.id || product.slug} {...product} />
              ))}
            </div>
          )}

          {/* Trust Badges */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 border-t border-black/10 pt-10">
            {TRUST.map((item) => (
              <div key={item.title} className="flex flex-col items-center gap-2 text-center">
                <span className="text-black/60">{item.icon}</span>
                <p className="text-sm font-semibold text-black">{item.title}</p>
                <p className="text-xs text-black/50">{item.desc}</p>
              </div>
            ))}
          </div>

        </div>
      </section>
    </div>
  );
};

export default Shops;
