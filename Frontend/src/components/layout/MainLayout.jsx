import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";
import WhatsAppCTA from "./WhatsAppCTA";

const MainLayout = () => {
  return (
    <div>
      <Navbar />
      <main className="pt-16 md:pt-20">
        <Outlet />
      </main>
      <Footer />
      <WhatsAppCTA />
    </div>
  );
};

export default MainLayout;
