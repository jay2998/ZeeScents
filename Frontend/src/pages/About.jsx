import { useSelector } from "react-redux";
import AboutSection from "../components/sections/AboutSection";
import HeroSection from "../components/sections/HeroSection";
import PartnersSection from "../components/sections/PartnerSection";
import { getCmsSection } from "../utils/cms";

const fallbackImage = "https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?auto=format&fit=crop&w=2200&q=90";
const resolveImg = (url) => {
  if (!url) return null;
  if (url.startsWith("http")) return url;
  if (url.startsWith("/uploads")) return `http://localhost:5000${url}`;
  return url;
};

const About = () => {
  const pages = useSelector((state) => state.site.pages);
  // Editable from the admin Website Editor -> About Us page
  const story = getCmsSection(pages, "about", "story") || {};

  return (
    <div>
      <HeroSection
        mode="about"
        image={resolveImg(story.image) || fallbackImage}
        badge={{ label: "About Us", text: "Crafting Experiences" }}
        heading={story.title || "Crafting Fine Fragrance"}
        subtext={story.content || "We believe a great scent is built with thoughtful composition, quality ingredients, and attention to every detail."}
      />
      <PartnersSection />
      <AboutSection />
    </div>
  );
};

export default About;
