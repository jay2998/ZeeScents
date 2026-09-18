import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import HeroSection from "../components/sections/HeroSection";
import SampleProduct from "../components/SampleProduct";
import { Leaf, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import { getCmsSection } from "../utils/cms";
import { resolveImg } from "../utils/resolveImg";
import apiClient from "../api/apiClient";

const ALL_PRODUCTS_LABEL = "All Products";
const fallbackHeroImage = "https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=2200&q=90";

const TRUST = [
  { icon: <Truck size={22} strokeWidth={1.5} />, title: "Free Shipping", desc: "On orders over 5,000 PKR" },
  { icon: <RotateCcw size={22} strokeWidth={1.5} />, title: "Easy Returns", desc: "30-day hassle-free returns" },
  { icon: <Leaf size={22} strokeWidth={1.5} />, title: "Sustainably Made", desc: "Authentic, carefully sourced ingredients" },
  { icon: <ShieldCheck size={22} strokeWidth={1.5} />, title: "Secure Checkout", desc: "SSL encrypted payments" },
];

const Shops = () => {
  const ALL_PRODUCTS = useSelector((state) => state.products?.items) || [];
  const loading = useSelector((state) => state.products.loading);
  const pages = useSelector((state) => state.site.pages);
  const [active, setActive] = useState(ALL_PRODUCTS_LABEL);
  const [query, setQuery] = useState("");

  // Category chips are pulled live from the real category catalog (the same
  // one managed in admin -> Categories) instead of a hardcoded, easily
  // stale list — so a category only shows here if it actually exists.
  const [categories, setCategories] = useState([]);
  useEffect(() => {
    let cancelled = false;
    apiClient.get("/categories").then((res) => {
      if (cancelled) return;
      const names = (res.data?.data || []).map((c) => c.name).filter(Boolean);
      setCategories(names);
    }).catch(() => {
      // Filter bar just falls back to "All Products" if this fails.
    });
    return () => { cancelled = true; };
  }, []);

  // Content editable from the admin Website Editor -> Shop / Catalog page
  const header = getCmsSection(pages, "shop", "header") || {};
  const promos = getCmsSection(pages, "shop", "promos") || {};
  const heroImage = resolveImg(header.image) || fallbackHeroImage;

  const filtered = ALL_PRODUCTS.filter((product) => {
    const categoryName = product.category_name || product.category || "";
    const productName = product.name || product.title || "";
    const matchesCategory = active === ALL_PRODUCTS_LABEL || categoryName === active;
    const matchesQuery = productName.toLowerCase().includes(query.toLowerCase());
    return matchesCategory && matchesQuery;
  });

  return (
    <div>
      <HeroSection
  mode="shop"
  image={heroImage}
  imagePosition="center center"
  mobileImagePosition="90% 20%"
  badge={{ label: header.badgeLabel || "Shop", text: header.badgeText || "Curated for you" }}
  heading={header.title || "Find your signature scent"}
  subtext={header.subtitle || "Browse our latest fragrances and timeless favourites"}
/>

      {promos.banner_text && (
        <div className="bg-black px-4 py-2.5 text-center text-xs font-medium tracking-wide text-white sm:text-sm">
          {promos.banner_text}
        </div>
      )}

      <section className="page-section bg-white">
        <div className="page-inner flex flex-col gap-10">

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
              {[ALL_PRODUCTS_LABEL, ...categories].map((cat) => (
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