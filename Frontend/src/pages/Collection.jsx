import HeroSection from "../components/sections/HeroSection";
import { ArrowRight } from "lucide-react";
import ProductSection from "../components/sections/ProductSection";
import CollectionStory from "../components/sections/CollectionStory";
import CollectionCard from "../components/sections/CollectionCard";
import { useNavigate } from "react-router-dom";

const Collection = () => {
  const navigate = useNavigate()
  return (
    <div className="bg-[#f8f8f8]">
      <HeroSection
  mode="collection"
  image="https://images.unsplash.com/photo-1563170351-be82bc888aa4?auto=format&fit=crop&w=2200&q=90"
  heading="The Fragrance Edit"
  subtext="Distinctive scents for every moment"
  primaryLabel="Shop fragrances"
/>

      <CollectionStory />
      <CollectionCard />

      <section className="bg-[#f8f8f8] py-8 sm:py-10 md:py-12 lg:py-14 xl:py-16">
        <div className="relative w-full overflow-hidden aspect-[4/5] sm:aspect-[16/10] lg:aspect-[16/7]">
          <img
            src="https://images.unsplash.com/photo-1590736969955-71cc94901144?auto=format&fit=crop&w=1800&q=90"
            alt="Featured fragrance"
            className="h-full w-full object-cover object-top"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/25 to-transparent" />

          <div className="absolute inset-0 flex items-end sm:items-center">
            <div className="max-w-xl px-4 py-5 sm:px-8 sm:py-8 md:px-12 lg:px-16">
              <span className="font-mono text-[10px] tracking-widest text-white/50 uppercase sm:text-xs">
                Featured Fragrance
              </span>

              <h3 className="mt-2 font-display text-2xl font-medium leading-tight text-white sm:text-3xl md:text-4xl lg:text-5xl">
                The Signature
                <br />
                Scent Edit
              </h3>

              <p className="mt-3 max-w-md text-sm leading-relaxed text-white/65 sm:text-base">
                Our most refined pieces brought together — layered, minimal, and
                built to move with you.
              </p>

              <button onClick={() =>navigate('/shops')} className="cursor-pointer mt-4 inline-flex w-fit items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-medium text-black transition hover:bg-white/90 sm:mt-6 sm:px-6">
                Shop the Edit <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>
      </section>

      <ProductSection />
    </div>
  );
};

export default Collection;
