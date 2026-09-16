import { useSelector } from "react-redux";
import CollectionCard from "../CollectionCard";
import SectionHeader from "../SectionHeader";
import { BsCollection } from "react-icons/bs";

const perfumeImage = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1000&q=85`;
const IMAGES1 = ["photo-1541643600914-78b084683601", "photo-1594035910387-fea47794261f", "photo-1615634260167-c8cdede054de", "photo-1592945403244-b3fbafd7f539", "photo-1563170351-be82bc888aa4"].map(perfumeImage);
const IMAGES2 = [perfumeImage("photo-1585386959984-a41552231693")];
const IMAGES3 = [perfumeImage("photo-1590736969955-71cc94901144")];

const DEFAULT_CARDS = [
  { images: IMAGES1, wearType: "Woody & Oud", wearBadge: "New", title1: "Deep, warm", title2: "oud collection", priceFrom: "$45.00", priceTo: "$79.00", reverse: false },
  { images: IMAGES2, wearType: "Floral", wearBadge: "New", title1: "Radiant floral", title2: "compositions", priceFrom: "$35.00", priceTo: "$150.00", reverse: true },
  { images: IMAGES3, wearType: "Fresh & Citrus", wearBadge: "2026", title1: "Bright everyday", title2: "fresh scents", priceFrom: "$25.00", priceTo: "$90.00", reverse: false },
];

const CollectionSection = () => {
  const sectionState = useSelector((state) => state.site.sections.find((s) => s.id === "collections"));
  const cards = sectionState?.content?.cards?.length ? sectionState.content.cards : DEFAULT_CARDS;

  return (
    <section className="bg-[#f8f8f8] px-4 sm:px-6 md:px-10 lg:px-16 xl:px-20 py-12 sm:py-16 md:py-20">
      <div className="flex w-full flex-col gap-6 sm:gap-8 lg:gap-10">
        <SectionHeader
          badge="Our Collections"
          icon={<BsCollection size={13} />}
          heading={
            <>
              Fragrance collections <br className="hidden sm:block" />
              made to be remembered
            </>
          }
          ctaLabel="Shop all items"
          ctaLink="/shops"
        />

        {cards.map((card, i) => (
          <CollectionCard
            key={i}
            images={Array.isArray(card.images) ? card.images : String(card.images || "").split(",").map((s) => s.trim()).filter(Boolean)}
            wearType={card.wearType}
            wearBadge={card.wearBadge}
            title1={card.title1}
            title2={card.title2}
            priceFrom={card.priceFrom}
            priceTo={card.priceTo}
            reverse={!!card.reverse}
          />
        ))}
      </div>
    </section>
  );
};

export default CollectionSection;