import { LuSparkles } from "react-icons/lu";
import { useMemo } from "react";
import SampleProduct from "../SampleProduct";
import SectionHeader from "../SectionHeader";
import { useSelector } from "react-redux";


const ProductSection = () => {
  const products = useSelector((state) => state.products?.items);
  const visibleProducts = useMemo(() => (products || []).slice(0, 3), [products]);

  return (
    <section className="bg-[#f8f8f8] px-4 sm:px-6 md:px-10 lg:px-16 xl:px-20 py-12 sm:py-16 md:py-20">
      <div className="flex w-full flex-col gap-8 sm:gap-10">
        <SectionHeader
          badge="New Arrivals"
          icon={<LuSparkles size={13} />}
          heading={
            <>
              New scents in <br /> our latest drop
            </>
          }
          ctaLabel="See all collections"
          ctaLink="/collections"
        />

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visibleProducts.map((product, index) => (
            <SampleProduct key={index} {...product} />
          ))}

          <div className="hidden sm:contents">
            {(products || []).slice(3).map((product, index) => (
              <SampleProduct key={index + 3} {...product} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default ProductSection;
