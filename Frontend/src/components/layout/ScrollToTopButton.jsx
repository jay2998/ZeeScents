import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { scrollToTop } from "../../utils/smoothScroll";

const ScrollToTopButton = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const updateVisibility = () => setVisible(window.scrollY > 400);
    updateVisibility();
    window.addEventListener("scroll", updateVisibility, { passive: true });
    return () => window.removeEventListener("scroll", updateVisibility);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="Scroll to top"
      title="Scroll to top"
      className="fixed bottom-40 right-5 z-40 flex h-12 w-12 items-center justify-center rounded-full border border-[#d19a25]/30 bg-white text-[#a8730b] shadow-[0_8px_24px_rgba(0,0,0,0.16)] transition hover:-translate-y-0.5 hover:bg-[#fbf4e5] focus:outline-none focus:ring-4 focus:ring-[#d19a25]/25 sm:right-6"
    >
      <ArrowUp size={21} aria-hidden="true" />
    </button>
  );
};

export default ScrollToTopButton;
