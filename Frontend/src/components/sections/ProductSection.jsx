import { LuSparkles } from "react-icons/lu";
import { useMemo } from "react";
import SampleProduct from "../SampleProduct";
import SectionHeader from "../SectionHeader";
import { useSelector } from "react-redux";


const ProductSection = () => {
  const products = useSelector((state) => state.products?.items);
  const sectionState = useSelector((state) => state.site.sections.find(s => s.id === "new-arrivals"));
  
  const visibleProducts = useMemo(() => {
    const allProducts = products || [];
    const slugs = sectionState?.content?.product_slugs;
    if (slugs && typeof slugs === 'string') {
      const slugArray = slugs.split(",").map(s => s.trim()).filter(Boolean);
      return slugArray.map(slug => allProducts.find(p => p.slug === slug)).filter(Boolean);
    }
    return allProducts.slice(0, 6);
  }, [products, sectionState]);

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
          ctaLabel="Shop Now"
          ctaLink="/shops"
        />

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visibleProducts.map((product, index) => (
            <SampleProduct key={index} {...product} />
          ))}
        </div>
      </div>
    </section>
  );
};

export default ProductSection;
