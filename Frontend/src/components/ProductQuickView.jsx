import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { resolveImg } from "../utils/resolveImg";

export default function ProductQuickView({ product, open, onClose }) {
  const [index, setIndex] = useState(0);
  const galleryRef = useRef(null);
  const images = (product?.images?.length ? product.images : [product?.image_url]).map(resolveImg).filter(Boolean);
  useEffect(() => { if (open) setIndex(0); }, [open, product?.id]);
  useEffect(() => {
    const closeOnEscape = (event) => event.key === "Escape" && onClose();
    if (open) window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open, onClose]);
  if (!open || !product) return null;
  const move = (step) => setIndex((current) => {
    const next = (current + step + images.length) % images.length;
    galleryRef.current?.children[next]?.scrollIntoView({ behavior: "smooth", block: "start" });
    return next;
  });
  return <div className="fixed inset-0 z-[70] flex items-end bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={product.name} onMouseDown={onClose}>
    <div className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-h-[88vh] sm:flex-row sm:rounded-3xl" onMouseDown={(event) => event.stopPropagation()}>
      <button type="button" onClick={onClose} className="absolute right-4 top-4 z-20 grid h-10 w-10 place-items-center rounded-full bg-white/90 text-black shadow" aria-label="Close product preview"><X size={19}/></button>
      <section className="relative min-h-[48vh] flex-1 bg-zinc-100 sm:min-h-0">
        <div ref={galleryRef} onScroll={(event) => setIndex(Math.round(event.currentTarget.scrollTop / Math.max(1, event.currentTarget.clientHeight)))} className="h-[48vh] snap-y snap-mandatory overflow-y-auto scroll-smooth sm:h-[88vh]">
          {images.map((image, imageIndex) => <div key={`${image}-${imageIndex}`} className="h-[48vh] snap-start sm:h-[88vh]"><img src={image} alt={`${product.name} ${imageIndex + 1}`} className="h-full w-full object-cover"/></div>)}
        </div>
        {images.length > 1 && <><button type="button" onClick={() => move(-1)} className="absolute left-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 shadow" aria-label="Previous image"><ChevronLeft size={18}/></button><button type="button" onClick={() => move(1)} className="absolute right-3 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 shadow" aria-label="Next image"><ChevronRight size={18}/></button><div className="absolute bottom-3 left-1/2 rounded-full bg-black/60 px-3 py-1 text-xs text-white">{index + 1} / {images.length}</div></>}
      </section>
      <section className="w-full overflow-y-auto p-6 sm:w-[42%] sm:p-8">
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-black/45">{product.category_name || "Fragrance"}</p>
        <h2 className="mt-2 font-display text-3xl font-medium text-black">{product.name}</h2>
        <p className="mt-3 text-xl font-semibold text-black">PKR {Number(product.price || 0).toLocaleString()}</p>
        {product.description && <div className="mt-7"><h3 className="font-medium text-black">Description</h3><p className="mt-2 text-sm leading-6 text-black/65">{product.description}</p></div>}
        {product.specifications && <div className="mt-6"><h3 className="font-medium text-black">Specifications</h3><p className="mt-2 whitespace-pre-line text-sm leading-6 text-black/65">{product.specifications}</p></div>}
        {product.video_url && <div className="mt-6"><h3 className="mb-2 font-medium text-black">Product video</h3><video className="w-full rounded-xl bg-black" controls src={product.video_url}/></div>}
      </section>
    </div>
  </div>;
}
