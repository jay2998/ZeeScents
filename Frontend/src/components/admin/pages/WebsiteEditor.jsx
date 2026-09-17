import { useState, useEffect, useRef } from "react";
import { PageHeader } from "../components/ui/PageHeader";
import { Button } from "../components/ui/Button";
import { FormField } from "../components/ui/FormField";
import { Save, Image as ImageIcon, LayoutTemplate, Layers, CheckCircle2, GripVertical, UploadCloud, Loader2, Search, X, Package } from "lucide-react";
import { getCmsPages, updateCmsSection, reorderCmsSections, uploadCmsImage, getProducts } from "../api/adminService";
import { useToast } from "../components/ui/Toast";
import { resolveImg } from "../../../utils/resolveImg";

// Fields that get a purpose-built control instead of a generic text input.
const ALIGN_OPTIONS = [
  { value: "left", label: "Left" },
  { value: "center", label: "Center" },
  { value: "right", label: "Right" },
];
const IMAGE_POSITION_OPTIONS = [
  { value: "center center", label: "Centered" },
  { value: "top center", label: "Top" },
  { value: "bottom center", label: "Bottom" },
  { value: "left center", label: "Left" },
  { value: "right center", label: "Right" },
];
const IMAGE_KEYS = new Set(["image", "image_url", "background_image", "banner_image", "logo_image"]);
const VIDEO_KEYS = new Set(["video_url", "video", "background_video"]);
const LONG_TEXT_KEYS = new Set(["content", "description", "text", "subtext", "subtitle", "banner_text", "tagline", "heading"]);
const ALIGN_KEYS = new Set(["textAlign", "align", "alignment"]);
const POSITION_KEYS = new Set(["imagePosition", "backgroundPosition"]);
const RANGE_KEYS = new Set(["overlay"]);
// Comma-separated list of product slugs — read this way by ProductSection.jsx
// and BestSeller.jsx (state.site.sections[id].content.product_slugs).
const PRODUCT_SLUGS_KEYS = new Set(["product_slugs"]);
// Repeatable object-array fields — Collections' `cards`, Fragrance Guide's
// `cards`, and Reviews' `reviews` all live here. Sub-field type is inferred
// per item the same way top-level fields are (name-based heuristics below).
const LIST_KEYS = new Set(["cards", "reviews", "faqs", "socials"]);

// Seed skeletons so the field appears (with the site's current live content
// as a starting point) even before anything has been saved for a section.
const SECTION_LIST_SEEDS = {
  "new-arrivals": {
    badge: "New Arrivals",
    heading: "New scents in our latest drop",
    subtext: "",
    ctaLabel: "Shop Now",
    ctaLink: "/shops",
    product_slugs: "",
  },
  "best-sellers": {
    badge: "Best Seller",
    heading: "Our signature best-selling scents",
    subtext: "",
    ctaLabel: "Shop Now",
    ctaLink: "/shops",
    product_slugs: "",
  },
  collections: {
    badge: "Our Collections",
    heading: "Fragrance collections made to be remembered",
    subtext: "",
    ctaLabel: "Shop all items",
    ctaLink: "/shops",
    cards: [
      { images: "https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=1000&q=85", wearType: "Woody & Oud", wearBadge: "New", title1: "Deep, warm", title2: "oud collection", priceFrom: "$45.00", priceTo: "$79.00", reverse: false },
      { images: "https://images.unsplash.com/photo-1585386959984-a41552231693?auto=format&fit=crop&w=1000&q=85", wearType: "Floral", wearBadge: "New", title1: "Radiant floral", title2: "compositions", priceFrom: "$35.00", priceTo: "$150.00", reverse: true },
      { images: "https://images.unsplash.com/photo-1590736969955-71cc94901144?auto=format&fit=crop&w=1000&q=85", wearType: "Fresh & Citrus", wearBadge: "2026", title1: "Bright everyday", title2: "fresh scents", priceFrom: "$25.00", priceTo: "$90.00", reverse: false },
    ],
  },
  "fragrance-guide": {
    badge: "What defines our scents",
    heading: "Where scent meets memory",
    subtext: "Thoughtful fragrance design blending memorable notes, balance and versatility for every kind of moment.",
    cards: [
      { id: 1, title: "Everyday Freshness", description: "Light, clean fragrances designed to feel effortless from morning through evening.", style01: "https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=1000&q=85", style02: "https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=1000&q=85" },
      { id: 2, title: "Modern Compositions", description: "Contemporary notes balance brightness, depth and warmth for an expressive signature.", style01: "https://images.unsplash.com/photo-1615634260167-c8cdede054de?auto=format&fit=crop&w=1000&q=85", style02: "https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?auto=format&fit=crop&w=1000&q=85" },
      { id: 3, title: "Effortless Layering", description: "Notes unfold naturally from first spray to dry-down, creating an intuitive scent journey.", style01: "https://images.unsplash.com/photo-1563170351-be82bc888aa4?auto=format&fit=crop&w=1000&q=85", style02: "https://images.unsplash.com/photo-1585386959984-a41552231693?auto=format&fit=crop&w=1000&q=85" },
      { id: 4, title: "Daily Essentials", description: "Essential scents to complement your daily rituals and memorable moments.", style01: "https://images.unsplash.com/photo-1590736969955-71cc94901144?auto=format&fit=crop&w=1000&q=85", style02: "https://images.unsplash.com/photo-1557170334-a9632e77c6e4?auto=format&fit=crop&w=1000&q=85" },
      { id: 5, title: "Lasting Design", description: "Thoughtful compositions focused on balance, longevity and real-life wearability.", style01: "https://images.unsplash.com/photo-1595425970377-c9703cf48b6d?auto=format&fit=crop&w=1000&q=85", style02: "https://images.unsplash.com/photo-1608528577891-eb055944f2e7?auto=format&fit=crop&w=1000&q=85" },
      { id: 6, title: "Clean Aesthetic", description: "Refined fragrances that feel close to the skin and become unmistakably yours.", style01: "https://images.unsplash.com/photo-1619994403073-2cec844b8e63?auto=format&fit=crop&w=1000&q=85", style02: "https://images.unsplash.com/photo-1547887538-e3a2f32cb1cc?auto=format&fit=crop&w=1000&q=85" },
    ],
  },
  reviews: {},
  "brand-film": {
    heading: "A fragrance for every memory",
    subtext: "We create expressive, long-lasting scents from nuanced notes and treasured ingredients—made to become part of your signature.",
    primaryLabel: "More About Us",
    primaryLink: "/about",
    secondaryLabel: "Contact Us",
    secondaryLink: "/contact",
    video_url: "",
  },
  intro: {
    badge: "About ZeeScents",
    heading: "More than perfume — a commitment to memorable compositions, thoughtful ingredients and your personal scent journey.",
  },
  story: {
    badgeLabel: "About Us",
    badgeText: "Crafting Experiences",
    title: "Crafting Fine Fragrance",
    content: "We believe a great scent is built with thoughtful composition, quality ingredients, and attention to every detail.",
    image: "",
  },
  form_text: {
    badgeLabel: "Hello",
    badgeText: "We'd love to hear from you",
    title: "Let's start a conversation",
    subtitle: "Have a question, collaboration idea, or just want to say hi? Our team is here to help.",
    primaryLabel: "Send a Message",
    secondaryLabel: "Visit Our Store",
    image : " "
  },
  info: {
    email: "hello@zeescents.com",
    emailSub: "We reply within 24 hours",
    phone: "+92 300 000 0000",
    phoneSub: "Mon–Fri, 9am to 6pm",
    address: "Lahore, Pakistan",
    addressSub: "By appointment only",
  },
  header: {
    badgeLabel: "Shop",
    badgeText: "Curated for you",
    title: "Find your signature scent",
    subtitle: "Browse our latest fragrances and timeless favourites",
    image: "",
  },
  promos: {
    banner_text: "",
  },
  stats: {
    cards: [
      { id: 1, image: "https://framerusercontent.com/images/pEBq80I4IeHuPWY6F4zlaCYPo.png?width=600&height=600", stat: "10M+", label: "Pieces worn daily" },
      { id: 2, image: "https://framerusercontent.com/images/gXeXEdJCGwcyaYKiWNSbF2Wf5Yg.jpeg?width=405&height=720", stat: "98%", label: "Customer Satisfaction" },
      { id: 3, image: "https://framerusercontent.com/images/nvGX8w2EmNhLJbIVjLMsGKTV4I.jpeg?width=640&height=640", stat: "300+", label: "Essential Styles" },
      { id: 4, image: "https://framerusercontent.com/images/k4gwIeU3rPPXIyxSMgWszrewfy8.png?width=600&height=452", stat: "500K+", label: "Community worldwide" },
    ],
  },
  partners: {
    trustText: "Trusted by 1k+ customers",
    rating: "4.9/5",
    ratingColor: "#ff6a00",
    avatars: "https://framerusercontent.com/images/xjBP37MgaLIT2MdXe0Kl896XmbM.png?width=80&height=80, https://framerusercontent.com/images/V6kvRnK4tvwVKtnM3SDW7g4T9I.png?width=80&height=80, https://framerusercontent.com/images/8Y1Vd6ysDPyE3ONSfgw125SCPw.png?width=80&height=80, https://framerusercontent.com/images/qL5xOqMFC6yF35qSRHaAWJGZQKU.png?width=80&height=80, https://framerusercontent.com/images/G8RDO1PQndTWIrwwR6NkSGjho.png?width=80&height=80",
  },
  brand: {
    tagline: "Minimal luxury for those who dress with intention. Curated drops, timeless pieces.",
    logo_image: "",
  },
  newsletter: {
    title: "Stay in the loop",
    subtitle: "Get first access to new drops, exclusive offers and stories from the studio.",
    placeholder: "your@email.com",
    buttonLabel: "Subscribe",
  },
  socials: {
    socials: [
      { platform: "Instagram", url: "https://instagram.com/zeescents" },
      { platform: "Twitter", url: "https://twitter.com/zeescents" },
      { platform: "Facebook", url: "https://facebook.com/zeescents" },
      { platform: "YouTube", url: "https://youtube.com/@zeescents" },
    ],
  },
  copyright: {
    text: "© 2026 ZeeScents. All rights reserved.",
  },
  faqs: {
    faqs: [
      { id: 1, question: "How long does shipping take?", answer: "Standard shipping takes 5–7 business days. Express shipping (2–3 days) is available at checkout." },
      { id: 2, question: "What is your return policy?", answer: "We offer a 30-day hassle-free return policy. Items must be unworn and in original packaging." },
      { id: 3, question: "Do you ship internationally?", answer: "Yes, we ship to over 40 countries. International delivery takes 10–14 business days." },
      { id: 4, question: "How do I choose a fragrance?", answer: "Each product page lists its notes and fragrance family. Start with the family you usually enjoy, then sample on skin." },
      { id: 5, question: "Can I modify or cancel my order?", answer: "Orders can be modified or cancelled within 12 hours of placement. Contact us immediately if needed." },
      { id: 6, question: "How should I store my perfume?", answer: "Keep the bottle upright in a cool, dry place away from heat and direct sunlight." },
    ],
  },
};

export const WebsiteEditor = () => {
  const [pages, setPages] = useState([]);
  const [selectedPage, setSelectedPage] = useState(null);
  const [selectedSection, setSelectedSection] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState({});
  const { push } = useToast();

  const [draggedSectionId, setDraggedSectionId] = useState(null);
  const [uploadingKey, setUploadingKey] = useState(null);
  const fileInputRefs = useRef({});

  const [allProducts, setAllProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(false);

  useEffect(() => {
    loadPages();
    loadProducts();
  }, []);

  const loadProducts = async () => {
    try {
      setProductsLoading(true);
      const list = await getProducts();
      setAllProducts(list || []);
    } catch (err) {
      push("Failed to load products.", "error");
    } finally {
      setProductsLoading(false);
    }
  };

  const loadPages = async () => {
    try {
      setLoading(true);
      const data = await getCmsPages();
      setPages(data);
      if (data.length > 0) {
        setSelectedPage(data[0]);
        if (data[0].sections.length > 0) {
          selectSection(data[0].sections[0]);
        }
      }
    } catch (err) {
      push("Failed to load CMS pages.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handlePageSelect = (page) => {
    setSelectedPage(page);
    if (page.sections.length > 0) {
      selectSection(page.sections[0]);
    } else {
      setSelectedSection(null);
    }
  };

  const selectSection = (section) => {
    setSelectedSection(section);
    try {
      const content = typeof section.content === 'string' ? JSON.parse(section.content) : section.content;
      const seed = SECTION_LIST_SEEDS[section.id];
      setFormData({ ...(seed || {}), ...(content || {}) });
    } catch (e) {
      setFormData(SECTION_LIST_SEEDS[section.id] || {});
    }
  };

  const handleFieldChange = (key, value) => {
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  const handleImageUpload = async (key, file) => {
    if (!file) return;
    setUploadingKey(key);
    try {
      const imageUrl = await uploadCmsImage(file);
      handleFieldChange(key, imageUrl);
    } catch (err) {
      push("Image upload failed. Try again.", "error");
    } finally {
      setUploadingKey(null);
    }
  };

  const handleSave = async () => {
    if (!selectedPage || !selectedSection) return;
    setIsSaving(true);
    try {
      await updateCmsSection(selectedPage.id, selectedSection.id, formData);
      setJustSaved(true);
      push("Section updated successfully.", "success");
      localStorage.removeItem("zeescents_site_settings");
      setTimeout(() => setJustSaved(false), 1800);
      
      setPages(prev => prev.map(p => {
        if (p.id !== selectedPage.id) return p;
        return {
          ...p,
          sections: p.sections.map(s => {
            if (s.id !== selectedSection.id) return s;
            return { ...s, content: formData };
          })
        };
      }));
    } catch (err) {
      push("Failed to save section.", "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDragStart = (e, section) => {
    setDraggedSectionId(section.id);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = async (e, targetSection) => {
    e.preventDefault();
    if (!draggedSectionId || draggedSectionId === targetSection.id) return;
    
    const sections = [...selectedPage.sections];
    const draggedIdx = sections.findIndex(s => s.id === draggedSectionId);
    const targetIdx = sections.findIndex(s => s.id === targetSection.id);
    
    const [draggedItem] = sections.splice(draggedIdx, 1);
    sections.splice(targetIdx, 0, draggedItem);
    
    // Update local immediately for snappy UI
    setPages(prev => prev.map(p => p.id === selectedPage.id ? { ...p, sections } : p));
    setSelectedPage(prev => ({ ...prev, sections }));
    setDraggedSectionId(null);
    
    try {
      const orderData = sections.map((s, i) => ({ id: s.id, sort_order: i }));
      await reorderCmsSections(selectedPage.id, orderData);
      localStorage.removeItem("zeescents_site_settings");
    } catch (err) {
      push("Failed to reorder sections.", "error");
      loadPages(); // rollback on failure
    }
  };

  if (loading) {
    return <div className="p-8 text-zs-charcoal/50">Loading CMS...</div>;
  }

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col">
      <PageHeader
        title="Website Editor"
        description="Manage page content, sections, and global settings like the footer. Drag sections to reorder them."
        actions={
          <Button variant="gold" icon={justSaved ? CheckCircle2 : Save} onClick={handleSave} loading={isSaving}>
            {justSaved ? "Saved" : "Save Changes"}
          </Button>
        }
      />

      <div className="mt-6 flex flex-1 overflow-hidden rounded-2xl border border-zs-beigeLine bg-[var(--zs-white)] shadow-zs">
        {/* Pages Sidebar */}
        <div className="w-64 shrink-0 overflow-y-auto border-r border-zs-beigeLine bg-zs-beige/40 p-4">
          <h3 className="mb-4 px-1 text-[11px] font-semibold uppercase tracking-wider text-zs-charcoal/45">
            Pages & Layouts
          </h3>
          <div className="flex flex-col gap-1">
            {pages.map((page) => {
              const active = selectedPage?.id === page.id;
              return (
                <button
                  key={page.id}
                  onClick={() => handlePageSelect(page)}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                    active
                      ? "bg-zs-gold/15 text-zs-gold"
                      : "text-zs-charcoal/70 hover:bg-zs-beige hover:text-zs-charcoal"
                  }`}
                >
                  <LayoutTemplate size={16} className={active ? "text-zs-gold" : "text-zs-charcoal/40"} />
                  {page.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Sections Sidebar with Drag & Drop */}
        <div className="w-64 shrink-0 overflow-y-auto border-r border-zs-beigeLine bg-zs-beige/20 p-4">
          <h3 className="mb-4 px-1 text-[11px] font-semibold uppercase tracking-wider text-zs-charcoal/45">
            {selectedPage?.name} Sections
          </h3>
          <div className="flex flex-col gap-1">
            {selectedPage?.sections.map((section) => {
              const active = selectedSection?.id === section.id;
              return (
                <div
                  key={section.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, section)}
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDrop(e, section)}
                  className={`flex cursor-move items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                    active
                      ? "bg-[var(--zs-white)] text-zs-charcoal shadow-sm ring-1 ring-zs-beigeLine"
                      : "text-zs-charcoal/55 hover:bg-[var(--zs-white)]/60"
                  }`}
                >
                  <button onClick={() => selectSection(section)} className="flex flex-1 items-center gap-3 overflow-hidden text-left outline-none">
                    <Layers size={16} className={active ? "text-zs-gold shrink-0" : "text-zs-charcoal/35 shrink-0"} />
                    <span className="truncate">{section.name}</span>
                  </button>
                  <GripVertical size={14} className="text-zs-charcoal/20 shrink-0" />
                </div>
              );
            })}
          </div>
        </div>

        {/* Editor Area */}
        <div className="flex-1 overflow-y-auto bg-[var(--zs-white)] p-8">
          {selectedSection ? (
            <div className="mx-auto max-w-2xl">
              <div className="mb-6 flex items-center gap-2 text-xs font-medium text-zs-charcoal/40">
                <span>{selectedPage?.name}</span>
                <span>/</span>
                <span className="text-zs-gold">{selectedSection.name}</span>
              </div>
              <h2 className="zs-display mb-6 text-xl font-semibold text-zs-charcoal">
                Editing: {selectedSection.name}
              </h2>

              <form className="flex flex-col gap-5" onSubmit={(e) => e.preventDefault()}>
                {/* Dynamically render fields based on formData keys — each key gets the
                    most appropriate control (image uploader, alignment picker, position
                    picker, range slider, long text, or a plain text input as fallback). */}
                {Object.keys(formData).map((key) => {
                  const label = <span className="capitalize">{key.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2")}</span>;

                  // Real video upload — drag/drop or click, with a URL fallback for
                  // pasting an already-hosted video instead of uploading a new file.
                  if (VIDEO_KEYS.has(key)) {
                    const isUploading = uploadingKey === key;
                    return (
                      <div key={key} className="flex flex-col gap-1.5">
                        <label className="text-sm font-medium text-zs-charcoal">{label}</label>
                        <div
                          onClick={() => !isUploading && fileInputRefs.current[key]?.click()}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            e.preventDefault();
                            const file = e.dataTransfer.files?.[0];
                            if (file) handleImageUpload(key, file);
                          }}
                          className="relative flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-zs-beigeLine bg-zs-beige/30 p-4 text-zs-charcoal/45 transition-colors hover:border-zs-gold/50 hover:bg-zs-gold/5 hover:text-zs-gold"
                        >
                          {isUploading ? (
                            <div className="flex h-40 w-full items-center justify-center">
                              <Loader2 size={26} className="animate-spin text-zs-gold" />
                            </div>
                          ) : formData[key] ? (
                            <div className="group relative w-full">
                              <video src={resolveImg(formData[key])} className="h-40 w-full rounded-md object-cover" muted />
                              <div className="absolute inset-0 flex items-center justify-center rounded-md bg-black/0 opacity-0 transition-opacity group-hover:bg-black/40 group-hover:opacity-100">
                                <span className="flex items-center gap-1.5 text-xs font-medium text-white">
                                  <UploadCloud size={14} /> Replace video
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-col items-center py-6">
                              <UploadCloud size={30} className="mb-2" />
                              <span className="text-sm">Click or drop a video to upload</span>
                            </div>
                          )}
                          <input
                            type="file"
                            accept="video/mp4,video/webm,video/quicktime"
                            ref={(el) => (fileInputRefs.current[key] = el)}
                            className="hidden"
                            onChange={(e) => handleImageUpload(key, e.target.files?.[0])}
                          />
                        </div>
                        <input
                          type="text"
                          value={formData[key] || ""}
                          onChange={(e) => handleFieldChange(key, e.target.value)}
                          className="w-full rounded-md border border-zs-beigeLine px-3 py-1.5 text-xs text-zs-charcoal/70 outline-none focus:border-zs-gold"
                          placeholder="Or paste a video URL directly"
                        />
                      </div>
                    );
                  }

                  // Real image upload — drag/drop or click, with a URL fallback for
                  // pasting an already-hosted image instead of uploading a new file.
                  if (IMAGE_KEYS.has(key)) {
                    const isUploading = uploadingKey === key;
                    return (
                      <div key={key} className="flex flex-col gap-1.5">
                        <label className="text-sm font-medium text-zs-charcoal">{label}</label>
                        <div
                          onClick={() => !isUploading && fileInputRefs.current[key]?.click()}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            e.preventDefault();
                            const file = e.dataTransfer.files?.[0];
                            if (file) handleImageUpload(key, file);
                          }}
                          className="relative flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-zs-beigeLine bg-zs-beige/30 p-4 text-zs-charcoal/45 transition-colors hover:border-zs-gold/50 hover:bg-zs-gold/5 hover:text-zs-gold"
                        >
                          {isUploading ? (
                            <div className="flex h-40 w-full items-center justify-center">
                              <Loader2 size={26} className="animate-spin text-zs-gold" />
                            </div>
                          ) : formData[key] ? (
                            <div className="group relative w-full">
                              <img src={resolveImg(formData[key])} alt="Preview" className="h-40 w-full rounded-md object-cover" />
                              <div className="absolute inset-0 flex items-center justify-center rounded-md bg-black/0 opacity-0 transition-opacity group-hover:bg-black/40 group-hover:opacity-100">
                                <span className="flex items-center gap-1.5 text-xs font-medium text-white">
                                  <UploadCloud size={14} /> Replace image
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-col items-center py-6">
                              <UploadCloud size={30} className="mb-2" />
                              <span className="text-sm">Click or drop an image to upload</span>
                            </div>
                          )}
                          <input
                            type="file"
                            accept="image/*"
                            ref={(el) => (fileInputRefs.current[key] = el)}
                            className="hidden"
                            onChange={(e) => handleImageUpload(key, e.target.files?.[0])}
                          />
                        </div>
                        <input
                          type="text"
                          value={formData[key] || ""}
                          onChange={(e) => handleFieldChange(key, e.target.value)}
                          className="w-full rounded-md border border-zs-beigeLine px-3 py-1.5 text-xs text-zs-charcoal/70 outline-none focus:border-zs-gold"
                          placeholder="Or paste an image URL directly"
                        />
                      </div>
                    );
                  }

                  // Text alignment — left / center / right picker
                  if (ALIGN_KEYS.has(key)) {
                    return (
                      <FormField key={key} label={label}>
                        <div className="flex gap-2">
                          {ALIGN_OPTIONS.map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => handleFieldChange(key, opt.value)}
                              className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                                formData[key] === opt.value
                                  ? "border-zs-gold bg-zs-gold/10 text-zs-gold"
                                  : "border-zs-beigeLine text-zs-charcoal/60 hover:border-zs-gold/40"
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </FormField>
                    );
                  }

                  // Image focal position — where the image is anchored within its box
                  if (POSITION_KEYS.has(key)) {
                    return (
                      <FormField key={key} label={label}>
                        <select
                          className="w-full rounded-xl border border-zs-beigeLine bg-[var(--zs-white)] px-4 py-2.5 text-sm text-zs-charcoal outline-none focus:border-zs-gold focus:ring-1 focus:ring-zs-gold"
                          value={formData[key] || "center center"}
                          onChange={(e) => handleFieldChange(key, e.target.value)}
                        >
                          {IMAGE_POSITION_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                          ))}
                        </select>
                      </FormField>
                    );
                  }

                  // Numeric range — e.g. dark overlay strength on a hero image
                  if (RANGE_KEYS.has(key)) {
                    const val = Number(formData[key]) || 0;
                    return (
                      <FormField key={key} label={<span className="flex items-center justify-between">{label}<span className="text-zs-charcoal/40">{val}%</span></span>}>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={val}
                          onChange={(e) => handleFieldChange(key, Number(e.target.value))}
                          className="w-full accent-zs-gold"
                        />
                      </FormField>
                    );
                  }

                  // Long free text
                  if (LONG_TEXT_KEYS.has(key)) {
                    return (
                      <FormField key={key} label={label}>
                        <textarea
                          rows={4}
                          className="w-full rounded-xl border border-zs-beigeLine bg-[var(--zs-white)] px-4 py-2.5 text-sm text-zs-charcoal outline-none transition-colors focus:border-zs-gold focus:ring-1 focus:ring-zs-gold"
                          value={formData[key] || ""}
                          onChange={(e) => handleFieldChange(key, e.target.value)}
                        />
                      </FormField>
                    );
                  }

                  // Product list — comma-separated slugs, edited as a live
                  // searchable picker against the real catalog.
                  if (PRODUCT_SLUGS_KEYS.has(key)) {
                    const selectedSlugs = String(formData[key] || "").split(",").map((s) => s.trim()).filter(Boolean);
                    return (
                      <ProductSlugsField
                        key={key}
                        label={label}
                        selectedSlugs={selectedSlugs}
                        allProducts={allProducts}
                        loading={productsLoading}
                        onChange={(slugs) => handleFieldChange(key, slugs.join(", "))}
                      />
                    );
                  }

                  // Product list — comma-separated slugs, edited as a live
                  // searchable picker against the real catalog.
                  if (PRODUCT_SLUGS_KEYS.has(key)) {
                    const selectedSlugs = String(formData[key] || "").split(",").map((s) => s.trim()).filter(Boolean);
                    return (
                      <ProductSlugsField
                        key={key}
                        label={label}
                        selectedSlugs={selectedSlugs}
                        allProducts={allProducts}
                        loading={productsLoading}
                        onChange={(slugs) => handleFieldChange(key, slugs.join(", "))}
                      />
                    );
                  }

                  // Repeatable object-array fields (Collections' cards,
                  // Fragrance Guide's cards, Reviews' reviews list).
                  if (LIST_KEYS.has(key) && Array.isArray(formData[key])) {
                    return (
                      <RepeatableListField
                        key={key}
                        label={label}
                        items={formData[key]}
                        onChange={(items) => handleFieldChange(key, items)}
                      />
                    );
                  }

                  // Fallback: plain text/short input (labels, links, titles, etc.)
                  return (
                    <FormField key={key} label={label}>
                      <input
                        type="text"
                        className="w-full rounded-xl border border-zs-beigeLine bg-[var(--zs-white)] px-4 py-2.5 text-sm text-zs-charcoal outline-none transition-colors focus:border-zs-gold focus:ring-1 focus:ring-zs-gold"
                        value={formData[key] ?? ""}
                        onChange={(e) => handleFieldChange(key, e.target.value)}
                      />
                    </FormField>
                  );
                })}
              </form>
            </div>
          ) : (
            <div className="flex h-full items-center justify-center text-zs-charcoal/40">Select a section to edit.</div>
          )}
        </div>
      </div>
    </div>
  );
};

/* --------------------------- Product slugs picker --------------------------- */

const ProductSlugsField = ({ label, selectedSlugs, allProducts, loading, onChange }) => {
  const [query, setQuery] = useState("");

  const selectedProducts = selectedSlugs
    .map((slug) => allProducts.find((p) => p.slug === slug))
    .filter(Boolean);

  const results = !query.trim()
    ? []
    : allProducts
        .filter((p) => !selectedSlugs.includes(p.slug))
        .filter((p) => p.name?.toLowerCase().includes(query.toLowerCase()))
        .slice(0, 8);

  const addProduct = (slug) => {
    onChange([...selectedSlugs, slug]);
    setQuery("");
  };
  const removeProduct = (slug) => onChange(selectedSlugs.filter((s) => s !== slug));
  const move = (index, direction) => {
    const next = [...selectedSlugs];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-2">
      <label className="text-sm font-medium text-zs-charcoal">{label}</label>
      <p className="text-xs text-zs-charcoal/45">
        Products shown here are pulled live from your catalog, in this order.
      </p>

      <div className="relative">
        <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zs-charcoal/35" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={loading ? "Loading products..." : "Search products to add..."}
          disabled={loading}
          className="w-full rounded-xl border border-zs-beigeLine bg-[var(--zs-white)] py-2.5 pl-9 pr-4 text-sm text-zs-charcoal outline-none transition-colors focus:border-zs-gold focus:ring-1 focus:ring-zs-gold"
        />
        {results.length > 0 && (
          <div className="absolute z-10 mt-1 w-full overflow-hidden rounded-xl border border-zs-beigeLine bg-[var(--zs-white)] shadow-lg">
            {results.map((product) => (
              <button
                key={product.slug}
                type="button"
                onClick={() => addProduct(product.slug)}
                className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-zs-beige/50"
              >
                <ProductThumb product={product} />
                <span className="flex-1 truncate">{product.name}</span>
                {product.price != null && (
                  <span className="text-xs text-zs-charcoal/45">${Number(product.price).toFixed(2)}</span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-1 flex flex-col gap-2">
        {selectedProducts.length === 0 && (
          <p className="rounded-xl border border-dashed border-zs-beigeLine px-4 py-6 text-center text-xs text-zs-charcoal/40">
            No products selected — the storefront will fall back to its default list.
          </p>
        )}
        {selectedProducts.map((product, index) => (
          <div key={product.slug} className="flex items-center gap-3 rounded-xl border border-zs-beigeLine bg-zs-beige/20 px-3 py-2">
            <div className="flex flex-col gap-0.5 text-zs-charcoal/30">
              <button type="button" onClick={() => move(index, -1)} disabled={index === 0} className="disabled:opacity-30" aria-label="Move up">▲</button>
              <button type="button" onClick={() => move(index, 1)} disabled={index === selectedProducts.length - 1} className="disabled:opacity-30" aria-label="Move down">▼</button>
            </div>
            <ProductThumb product={product} />
            <div className="flex-1 truncate">
              <p className="truncate text-sm font-medium text-zs-charcoal">{product.name}</p>
              {product.price != null && <p className="text-xs text-zs-charcoal/45">${Number(product.price).toFixed(2)}</p>}
            </div>
            <button type="button" onClick={() => removeProduct(product.slug)} aria-label="Remove product" className="rounded-lg p-1.5 text-zs-charcoal/35 hover:bg-red-50 hover:text-red-600">
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

const ProductThumb = ({ product }) => {
  const src = resolveImg(product.image_url);
  return src ? (
    <img src={src} alt={product.name} className="h-9 w-9 shrink-0 rounded-md object-cover" />
  ) : (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-zs-beige text-zs-charcoal/35">
      <Package size={15} />
    </span>
  );
};

/* ------------------------- Repeatable list field ------------------------- */

// Sub-field type inferred from its name — same heuristics as the top-level
// field renderer, just applied per-item inside the list.
const isImageField = (name) => /image|avatar|logo|style0|style1|photo/i.test(name);
const isMultiImageField = (name) => name === "images";
const isLongTextField = (name) => /description|text|subtext|content|answer/i.test(name);
const isBooleanField = (val) => typeof val === "boolean";
const HIDDEN_ITEM_KEYS = new Set(["id"]);

const blankItemFrom = (template) => {
  const blank = {};
  Object.keys(template || {}).forEach((k) => {
    if (k === "id") { blank.id = Date.now(); return; }
    blank[k] = typeof template[k] === "boolean" ? false : "";
  });
  return blank;
};

const RepeatableListField = ({ label, items, onChange }) => {
  const [uploadingAt, setUploadingAt] = useState(null); // `${index}-${fieldName}`

  const updateItem = (index, fieldName, value) => {
    const next = items.map((item, i) => (i === index ? { ...item, [fieldName]: value } : item));
    onChange(next);
  };

  const removeItem = (index) => onChange(items.filter((_, i) => i !== index));
  const addItem = () => onChange([...items, blankItemFrom(items[0])]);
  const move = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const handleUpload = async (index, fieldName, file) => {
    if (!file) return;
    const uploadKey = `${index}-${fieldName}`;
    setUploadingAt(uploadKey);
    try {
      const imageUrl = await uploadCmsImage(file);
      updateItem(index, fieldName, imageUrl);
    } finally {
      setUploadingAt(null);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-zs-charcoal">{label}</label>
        <button
          type="button"
          onClick={addItem}
          className="flex items-center gap-1 rounded-lg border border-zs-beigeLine px-2.5 py-1.5 text-xs font-medium text-zs-charcoal/60 hover:border-zs-gold/50 hover:text-zs-gold"
        >
          + Add item
        </button>
      </div>

      <div className="flex flex-col gap-4">
        {items.map((item, index) => (
          <div key={item.id ?? index} className="rounded-xl border border-zs-beigeLine bg-zs-beige/15 p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-zs-charcoal/40">Item {index + 1}</span>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => move(index, -1)} disabled={index === 0} className="rounded p-1 text-zs-charcoal/35 disabled:opacity-30" aria-label="Move up">▲</button>
                <button type="button" onClick={() => move(index, 1)} disabled={index === items.length - 1} className="rounded p-1 text-zs-charcoal/35 disabled:opacity-30" aria-label="Move down">▼</button>
                <button type="button" onClick={() => removeItem(index)} className="rounded p-1 text-zs-charcoal/35 hover:text-red-600" aria-label="Remove item">
                  <X size={14} />
                </button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {Object.keys(item).filter((k) => !HIDDEN_ITEM_KEYS.has(k)).map((fieldName) => {
                const fieldLabel = fieldName.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2");
                const uploadKey = `${index}-${fieldName}`;
                const value = item[fieldName];

                if (isBooleanField(value)) {
                  return (
                    <label key={fieldName} className="flex items-center gap-2 text-sm text-zs-charcoal capitalize">
                      <input type="checkbox" checked={value} onChange={(e) => updateItem(index, fieldName, e.target.checked)} className="accent-zs-gold" />
                      {fieldLabel}
                    </label>
                  );
                }

                if (isMultiImageField(fieldName)) {
                  const urls = Array.isArray(value) ? value.join(", ") : String(value || "");
                  return (
                    <div key={fieldName} className="flex flex-col gap-1 sm:col-span-2">
                      <span className="text-xs font-medium capitalize text-zs-charcoal/55">{fieldLabel} (comma-separated URLs)</span>
                      <textarea
                        rows={2}
                        value={urls}
                        onChange={(e) => updateItem(index, fieldName, e.target.value)}
                        className="w-full rounded-lg border border-zs-beigeLine bg-[var(--zs-white)] px-3 py-2 text-xs text-zs-charcoal outline-none focus:border-zs-gold"
                      />
                    </div>
                  );
                }

                if (isImageField(fieldName)) {
                  const isUploading = uploadingAt === uploadKey;
                  return (
                    <div key={fieldName} className="flex flex-col gap-1">
                      <span className="text-xs font-medium capitalize text-zs-charcoal/55">{fieldLabel}</span>
                      <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-zs-beigeLine bg-[var(--zs-white)] px-2 py-1.5 text-xs text-zs-charcoal/50 hover:border-zs-gold/50">
                        {isUploading ? <Loader2 size={13} className="animate-spin" /> : value ? (
                          <img src={resolveImg(value)} alt="" className="h-6 w-6 rounded object-cover" />
                        ) : <ImageIcon size={13} />}
                        <span className="truncate">{isUploading ? "Uploading..." : value ? "Replace" : "Upload image"}</span>
                        <input type="file" accept="image/*" className="hidden" onChange={(e) => handleUpload(index, fieldName, e.target.files?.[0])} />
                      </label>
                      <input
                        type="text"
                        value={value || ""}
                        onChange={(e) => updateItem(index, fieldName, e.target.value)}
                        placeholder="Or paste image URL"
                        className="w-full rounded-md border border-zs-beigeLine px-2 py-1 text-[11px] text-zs-charcoal/60 outline-none focus:border-zs-gold"
                      />
                    </div>
                  );
                }

                if (isLongTextField(fieldName)) {
                  return (
                    <div key={fieldName} className="flex flex-col gap-1 sm:col-span-2">
                      <span className="text-xs font-medium capitalize text-zs-charcoal/55">{fieldLabel}</span>
                      <textarea
                        rows={2}
                        value={value ?? ""}
                        onChange={(e) => updateItem(index, fieldName, e.target.value)}
                        className="w-full rounded-lg border border-zs-beigeLine bg-[var(--zs-white)] px-3 py-2 text-xs text-zs-charcoal outline-none focus:border-zs-gold"
                      />
                    </div>
                  );
                }

                return (
                  <div key={fieldName} className="flex flex-col gap-1">
                    <span className="text-xs font-medium capitalize text-zs-charcoal/55">{fieldLabel}</span>
                    <input
                      type="text"
                      value={value ?? ""}
                      onChange={(e) => updateItem(index, fieldName, e.target.value)}
                      className="w-full rounded-lg border border-zs-beigeLine bg-[var(--zs-white)] px-3 py-2 text-xs text-zs-charcoal outline-none focus:border-zs-gold"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        {items.length === 0 && (
          <p className="rounded-xl border border-dashed border-zs-beigeLine px-4 py-6 text-center text-xs text-zs-charcoal/40">
            No items yet. Click "Add item" to create one.
          </p>
        )}
      </div>
    </div>
  );
};