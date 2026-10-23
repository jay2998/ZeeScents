import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";
import WhatsAppCTA from "./WhatsAppCTA";
import AIChatCTA from "./AIChatCTA";
import SmoothScroll from "./SmoothScroll";
import ScrollToTopButton from "./ScrollToTopButton";

const MainLayout = () => {
  return (
    <div>
      <SmoothScroll />
      <Navbar />
      <main className="pt-16 md:pt-20">
        <Outlet />
      </main>
      <Footer />
      <WhatsAppCTA />
      <AIChatCTA />
      <ScrollToTopButton />
    </div>
  );
};

export default MainLayout;
