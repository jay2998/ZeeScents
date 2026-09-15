import AboutSection from "../components/sections/AboutSection";
import HeroSection from "../components/sections/HeroSection";
import PartnersSection from "../components/sections/PartnerSection";

const About = () => {
  return (
    <div>
  <HeroSection
  mode="about"
  image="https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?auto=format&fit=crop&w=2200&q=90"
  badge={{ label: "About Us", text: "Crafting Experiences" }}
  heading="Crafting Fine Fragrance"
  subtext="We believe a great scent is built with thoughtful composition, quality ingredients, and attention to every detail."
/>
      <PartnersSection/>
      <AboutSection/>
    </div>
  );
};

export default About;
