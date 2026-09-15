import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import SampleProduct from "../SampleProduct";
import SectionHeader from "../SectionHeader";
import { Crown } from "lucide-react";

const BestSeller = () => {
  const products = useSelector(state => state.products?.items) || [];
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 640);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  const visibleProducts = isMobile ? products.slice(0, 3) : products;

  return (
    <section className="bg-[#f8f8f8] px-4 sm:px-6 md:px-10 lg:px-16 xl:px-20 py-12 sm:py-16 md:py-20">
      <div className="flex w-full flex-col gap-8 sm:gap-10">
        <SectionHeader
          badge="Best Seller"
          icon={<Crown size={13} />}
          heading={
            <>
              Our signature <br /> best-selling scents
            </>
          }
          ctaLabel="See all collections"
          ctaLink="/collections"
        />

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visibleProducts.map((product) => (
            <SampleProduct key={product.slug} {...product} />
          ))}
        </div>
      </div>
    </section>
  );
};

export default BestSeller;
