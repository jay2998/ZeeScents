import BestSeller from "../components/sections/BestSeller";
import BlogSection from "../components/sections/BlogSection";
import CollectionSection from "../components/sections/CollectionSection";
import HeroSection from "../components/sections/HeroSection";
import ProductSection from "../components/sections/ProductSection";
import ReviewSection from "../components/sections/ReviewSection";
import StyleWearSection from "../components/sections/StyleWearSection";
import VideoSection from "../components/sections/VideoSection";
import { useSelector } from "react-redux";

const Home = () => {
  const { hero, sections } = useSelector((state) => state.site);
  const sectionComponents = {
    "new-arrivals": ProductSection,
    "brand-film": VideoSection,
    "best-sellers": BestSeller,
    collections: CollectionSection,
    reviews: ReviewSection,
    "fragrance-guide": StyleWearSection,
    journal: BlogSection,
  };

  return (
    <>
      {hero.isVisible && <HeroSection
        mode="hero"
        image={hero.image}
        imagePosition={hero.imagePosition}
        textAlign={hero.textAlign}
        overlay={hero.overlay}
        badge={{ label: hero.badge.split(" · ")[0], text: hero.badge.split(" · ").slice(1).join(" · ") }}
        heading={hero.heading}
        subtext={hero.subtext}
        primaryLabel={hero.primaryLabel}
        primaryLink={hero.primaryLink}
        secondaryLabel={hero.secondaryLabel}
        secondaryLink={hero.secondaryLink}
      />}
      {sections.filter((section) => section.isVisible).map((section) => {
        const Section = sectionComponents[section.id];
        return Section ? <Section key={section.id} /> : null;
      })}
    </>
  );
};

export default Home;
