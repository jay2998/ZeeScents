import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  Star,
  Truck,
  RotateCcw,
  ShieldCheck,
  Heart,
  Minus,
  Plus,
  Check,
  Send,
} from "lucide-react";
import { fetchProductBySlug } from "../features/products/productsThunks";
import { addToCartThunk as addToCart } from "../features/cart/cartThunks";
import { toggleWishlist } from "../features/wishlist/wishlistSlice";
import { toggleWishlistThunk } from "../features/wishlist/wishlistThunks";
import { openCart, openLogin } from "../store/slice/Uislice";
import { resolveImg } from "../utils/resolveImg";
import { fetchProductReviewsRequest, submitReviewRequest } from "../api/reviewsApi";

// Pull a numeric value out of a formatted price string ("$49.99" → 49.99).
const parsePrice = (value) => {
  if (typeof value === "number") return value;
  const match = String(value ?? "").match(/[\d,.]+/);
  return match ? parseFloat(match[0].replace(/,/g, "")) : 0;
};

const discountPercent = (price, discount) => {
  if (!price || !discount) return null;
  const pct = Math.round(((discount - price) / discount) * 100);
  return pct > 0 ? pct : null;
};

// Real per-star breakdown, computed from the actual reviews for this
// product rather than a fabricated distribution.
const ratingBreakdown = (reviews) => {
  const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  reviews.forEach((r) => {
    const star = Math.round(r.rating);
    if (counts[star] !== undefined) counts[star] += 1;
  });
  const total = reviews.length || 1;
  return [5, 4, 3, 2, 1].map((stars) => ({
    stars,
    pct: Math.round((counts[stars] / total) * 100),
  }));
};

// ─── Rating stars — amber is the one accent this page spends ─────────────
const RatingStars = ({ rating, size = 14 }) => (
  <div className="flex items-center gap-0.5">
    {Array.from({ length: 5 }).map((_, i) => {
      const filled = i + 1 <= Math.round(rating);
      return (
        <Star
          key={i}
          size={size}
          className={filled ? "fill-[#c9a96e] text-[#c9a96e]" : "text-[#000000]/15"}
        />
      );
    })}
  </div>
);

// ─── Write a review — star picker + comment, posted to the real backend ───
const WriteReview = ({ productId, isAuthenticated, onSubmitted }) => {
  const dispatch = useDispatch();
  const [comment, setComment] = useState("");
  const [selectedRating, setSelectedRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      dispatch(openLogin());
      return;
    }
    if (!comment.trim() || selectedRating === 0) return;

    setSubmitting(true);
    setError("");
    try {
      await submitReviewRequest({ product_id: productId, rating: selectedRating, comment: comment.trim() });
      setSubmitted(true);
      setComment("");
      setSelectedRating(0);
      onSubmitted?.();
      setTimeout(() => setSubmitted(false), 3000);
    } catch (err) {
      setError(err.response?.data?.message || "We couldn't submit your review. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-lg bg-[#F1ECE3] p-6 sm:p-8">
      <h3 className="font-serif text-lg text-[#000000]">Write a Review</h3>
      <p className="mt-1 text-sm text-[#000000]/55">
        {isAuthenticated
          ? "Share what you thought — it helps other shoppers decide."
          : "Log in to write a review — only customers who've purchased this product can review it."}
      </p>

      <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4">
        <div className="flex items-center gap-1">
          {Array.from({ length: 5 }).map((_, i) => {
            const value = i + 1;
            const filled = value <= (hoverRating || selectedRating);
            return (
              <button
                key={value}
                type="button"
                aria-label={`Rate ${value} star${value > 1 ? "s" : ""}`}
                onClick={() => setSelectedRating(value)}
                onMouseEnter={() => setHoverRating(value)}
                onMouseLeave={() => setHoverRating(0)}
                className="p-0.5"
              >
                <Star
                  size={22}
                  className={filled ? "fill-[#c9a96e] text-[#c9a96e]" : "text-[#000000]/20"}
                />
              </button>
            );
          })}
        </div>

        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Tell us how it wears, how long it lasts, and how it made you feel..."
          rows={4}
          className="w-full resize-none rounded-lg border border-[#000000]/12 bg-white px-4 py-3 text-sm text-[#000000] outline-none placeholder:text-[#000000]/35 focus:border-[#000000]/35"
        />

        {error && <p className="text-xs text-red-600">{error}</p>}

        <div className="flex items-center gap-4">
          <button
            type="submit"
            disabled={submitting}
            className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#000000] px-6 text-sm font-medium text-white transition-colors hover:bg-[#c9a96e] disabled:opacity-60"
          >
            {submitted ? (
              <>
                <Check size={16} /> Submitted
              </>
            ) : (
              <>
                <Send size={15} /> {isAuthenticated ? (submitting ? "Submitting..." : "Submit Review") : "Log in to review"}
              </>
            )}
          </button>
          {submitted && (
            <span className="text-sm text-[#000000]/50">Thanks for your feedback!</span>
          )}
        </div>
      </form>
    </div>
  );
};

// ─── Reviews section — real summary/list, and the review form ────────────
const ReviewsSection = ({ productId, isAuthenticated }) => {
  const [reviews, setReviews] = useState([]);
  const [summary, setSummary] = useState({ avg_rating: 0, total_reviews: 0 });
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    fetchProductReviewsRequest(productId)
      .then((res) => {
        setReviews(res.data || []);
        setSummary(res.summary || { avg_rating: 0, total_reviews: 0 });
      })
      .catch(() => {
        setReviews([]);
        setSummary({ avg_rating: 0, total_reviews: 0 });
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (productId) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId]);

  const breakdown = ratingBreakdown(reviews);
  const rating = Number(summary.avg_rating) || 0;
  const totalReviews = Number(summary.total_reviews) || 0;

  return (
    <div className="flex flex-col gap-8">
      <h2 className="font-serif text-2xl text-[#000000] sm:text-[28px]">
        Reviews ({totalReviews.toLocaleString()})
      </h2>

      <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:gap-12">
        {/* Summary — left */}
        <div className="flex w-full flex-col gap-6 sm:flex-row sm:items-center sm:gap-10 lg:w-[45%] lg:flex-col lg:items-start lg:gap-6">
          <div className="flex shrink-0 flex-col items-start gap-1.5">
            <span className="font-serif text-4xl text-[#000000]">{totalReviews ? rating.toFixed(1) : "—"}</span>
            <RatingStars rating={rating} size={15} />
            <span className="text-xs text-[#000000]/45">
              {totalReviews ? `Based on ${totalReviews.toLocaleString()} reviews` : "No reviews yet — be the first"}
            </span>
          </div>

          <div className="flex w-full max-w-md flex-col gap-2">
            {breakdown.map((row) => (
              <div key={row.stars} className="flex items-center gap-3">
                <span className="w-3 text-xs text-[#000000]/50">{row.stars}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#000000]/8">
                  <div
                    className="h-full rounded-full bg-[#c9a96e]"
                    style={{ width: `${row.pct}%` }}
                  />
                </div>
                <span className="w-8 text-right text-xs text-[#000000]/40">
                  {row.pct}%
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Write a review — right, alongside the summary */}
        <div className="w-full lg:w-[55%]">
          <WriteReview productId={productId} isAuthenticated={isAuthenticated} onSubmitted={load} />
        </div>
      </div>

      {/* Individual reviews */}
      {!loading && reviews.length > 0 && (
        <div className="flex flex-col divide-y divide-[#000000]/8 border-t border-[#000000]/8">
          {reviews.map((r) => (
            <div key={r.id} className="flex flex-col gap-1.5 py-5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-[#000000]">
                  {r.first_name} {r.last_name?.[0] ? `${r.last_name[0]}.` : ""}
                </span>
                <span className="text-xs text-[#000000]/40">
                  {new Date(r.created_at).toLocaleDateString()}
                </span>
              </div>
              <RatingStars rating={r.rating} size={13} />
              {r.comment && <p className="text-sm text-[#000000]/70">{r.comment}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ─── Main Component ─────────────────────────────────────────────────────────
const ProductDetails = ({ breadcrumbBase = "/shop" }) => {
  const { slug } = useParams();
  const dispatch = useDispatch();
  const [activeImage, setActiveImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  const wishlistItems = useSelector((state) => state.wishlist?.items) || [];
  const isWishlisted = wishlistItems.includes(slug);
  const isAuthenticated = useSelector((state) => state.auth.isAuthenticated);

  const { currentProduct: product, loading } = useSelector((state) => state.products);
  const [reviewSummary, setReviewSummary] = useState({ avg_rating: 0, total_reviews: 0 });

  const handleToggleWishlist = () => {
    if (!isAuthenticated) {
      // Guests keep the old local-only behavior — nothing to sync yet.
      dispatch(toggleWishlist(product.slug));
      return;
    }
    dispatch(toggleWishlistThunk({ productId: product.id, slug: product.slug, isWishlisted }));
  };

  useEffect(() => {
    if (product?.id) {
      fetchProductReviewsRequest(product.id)
        .then((res) => setReviewSummary(res.summary || { avg_rating: 0, total_reviews: 0 }))
        .catch(() => setReviewSummary({ avg_rating: 0, total_reviews: 0 }));
    }
  }, [product?.id]);

  useEffect(() => {
    if (slug) dispatch(fetchProductBySlug(slug));
    setActiveImage(0);
  }, [dispatch, slug]);

  if (loading) {
    return (
      <section className="flex min-h-screen items-center justify-center bg-white">
        <div className="text-sm text-[#000000]/40">Loading...</div>
      </section>
    );
  }

  if (!product) {
    return (
      <section className="flex min-h-[60vh] flex-col items-center justify-center gap-3 bg-white text-center">
        <p className="font-serif text-lg text-[#000000]">Product not found</p>
        <Link to={breadcrumbBase} className="text-sm text-[#000000]/60 underline">
          Back to shop
        </Link>
      </section>
    );
  }

    const images = (product.images?.length ? product.images : [product.image_url]).map(resolveImg).filter(Boolean);
  const price = parsePrice(product.price);
  const discount = product.discount ? parsePrice(product.discount) : null;
  const savePct = discountPercent(price, discount);

  const rating = Number(reviewSummary.avg_rating) || 0;
  const totalReviews = Number(reviewSummary.total_reviews) || 0;

  const handleQuantity = (delta) =>
    setQuantity((prev) => Math.min(10, Math.max(1, prev + delta)));

  const handleAddToBag = () => {
    dispatch(addToCart({ productId: product.id, quantity }));
    dispatch(openCart());
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1800);
  };

  return (
    <section className="min-h-screen bg-white pt-24 sm:pt-28 md:pt-32">
      <div className="mx-auto max-w-[1200px] px-5 pb-8 sm:pb-10">
        {/* Breadcrumb */}
        <div className="mb-6 flex flex-wrap items-center gap-1.5 text-[13px] text-[#000000]/45">
          <Link to="/" className="transition-colors hover:text-[#000000]">
            Home
          </Link>
          <span>/</span>
          <Link to={breadcrumbBase} className="transition-colors hover:text-[#000000]">
            Shop
          </Link>
          {product.category && (
            <>
              <span>/</span>
              <span>{product.category}</span>
            </>
          )}
          <span>/</span>
          <span className="text-[#000000]/70">{product.name}</span>
        </div>

        <div className="flex flex-col gap-10 lg:flex-row lg:gap-12">
          {/* ─── LEFT: Image Gallery ──────────────────────────────────── */}
          <div className="flex w-full flex-col gap-3 lg:sticky lg:top-28 lg:w-[42%] lg:self-start">
            <div className="relative mx-auto aspect-[5/4] w-full max-w-[420px] overflow-hidden rounded-lg bg-[#F1ECE3] lg:max-w-none">
              <img
                src={images[activeImage]}
                alt={product.name}
                className="h-full w-full object-cover object-center"
              />
              {product.badge && (
                <div className="absolute left-4 top-4 rounded-full bg-[#000000] px-3 py-1.5 text-xs font-medium text-white">
                  {product.badge}
                </div>
              )}
              {savePct && (
                <div className="absolute right-4 top-4 rounded-full bg-[#c9a96e] px-3 py-1.5 text-xs font-medium text-white">
                  -{savePct}%
                </div>
              )}
            </div>

            {images.length > 1 && (
              <div className="mx-auto flex w-full max-w-[420px] gap-2.5 lg:max-w-none">
                {images.map((img, index) => (
                  <button
                    key={index}
                    onClick={() => setActiveImage(index)}
                    className={`relative aspect-square w-16 shrink-0 overflow-hidden rounded-md transition-opacity ${
                      activeImage === index ? "opacity-100" : "opacity-40 hover:opacity-70"
                    }`}
                  >
                    <img
                      src={img}
                      alt={`${product.name} view ${index + 1}`}
                      className="h-full w-full object-cover object-center"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* ─── RIGHT: Product Details ───────────────────────────────── */}
          <div className="flex w-full flex-col gap-5 lg:w-[58%]">
            <div className="flex flex-col gap-3">
              <h1 className="font-serif text-[clamp(1.9rem,3.6vw,2.75rem)] leading-[1.1] text-[#000000]">
                {product.name}
              </h1>

              <div className="flex items-center gap-2.5">
                <RatingStars rating={rating} />
                <span className="text-sm font-medium text-[#000000]">{totalReviews ? rating.toFixed(1) : "—"}</span>
                <span className="text-sm text-[#000000]/40">
                  {totalReviews ? `(${totalReviews.toLocaleString()} reviews)` : "(No reviews yet)"}
                </span>
              </div>
            </div>

            {/* Pricing */}
            <div className="flex items-center gap-3 border-b border-[#000000]/10 pb-5">
              <span className="text-2xl font-semibold text-[#000000]">
                {product.price}
              </span>
              {product.discount && (
                <span className="text-base text-[#000000]/35 line-through">
                  {product.discount}
                </span>
              )}
              {savePct && (
                <span className="rounded-full bg-[#F1ECE3] px-2.5 py-1 text-xs font-semibold text-[#c9a96e]">
                  Save {savePct}%
                </span>
              )}
            </div>

            {/* Quantity — bordered stepper, label and control aligned */}
            <div className="flex items-center justify-between pt-1">
              <span className="text-sm font-medium text-[#000000]">Quantity</span>
              <div className="flex items-center rounded-lg border border-[#000000]/15">
                <button
                  onClick={() => handleQuantity(-1)}
                  aria-label="Decrease quantity"
                  className="flex h-11 w-11 items-center justify-center text-[#000000]/60 transition-colors hover:text-[#000000] disabled:opacity-30"
                  disabled={quantity <= 1}
                >
                  <Minus size={16} />
                </button>
                <span className="w-8 text-center text-sm font-semibold text-[#000000]">
                  {quantity}
                </span>
                <button
                  onClick={() => handleQuantity(1)}
                  aria-label="Increase quantity"
                  className="flex h-11 w-11 items-center justify-center text-[#000000]/60 transition-colors hover:text-[#000000] disabled:opacity-30"
                  disabled={quantity >= 10}
                >
                  <Plus size={16} />
                </button>
              </div>
            </div>

            {/* Actions — Add to Bag leads, wishlist is a fixed square beside it */}
            <div className="flex items-center gap-3">
              <button
                onClick={handleAddToBag}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[#000000] text-[15px] font-medium text-white transition-colors hover:bg-[#c9a96e] active:scale-[0.98]"
              >
                {justAdded ? (
                  <>
                    <Check size={16} /> Added to Bag
                  </>
                ) : (
                  "Add to Bag"
                )}
              </button>

              <button
                onClick={handleToggleWishlist}
                aria-label="Toggle wishlist"
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ring-1 transition-all active:scale-[0.97] ${
                  isWishlisted
                    ? "bg-[#000000] text-white ring-[#000000]"
                    : "bg-white text-[#000000] ring-[#000000]/15 hover:ring-[#000000]/35"
                }`}
              >
                <Heart size={18} fill={isWishlisted ? "currentColor" : "none"} />
              </button>
            </div>

            {/* Shipping / returns / checkout — a slim text strip, not boxed cards */}
            <div className="grid grid-cols-1 divide-y divide-[#000000]/8 border-y border-[#000000]/8 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <div className="flex items-center gap-2.5 py-3 sm:justify-center sm:py-4">
                <Truck size={15} className="text-[#000000]/50" />
                <span className="text-[13px] text-[#000000]/65">Free shipping over $80</span>
              </div>
              <div className="flex items-center gap-2.5 py-3 sm:justify-center sm:py-4">
                <RotateCcw size={15} className="text-[#000000]/50" />
                <span className="text-[13px] text-[#000000]/65">30-day returns</span>
              </div>
              <div className="flex items-center gap-2.5 py-3 sm:justify-center sm:py-4">
                <ShieldCheck size={15} className="text-[#000000]/50" />
                <span className="text-[13px] text-[#000000]/65">Secure checkout</span>
              </div>
            </div>

            {/* Description */}
            {product.description && (
              <div className="flex flex-col gap-2">
                <h3 className="font-serif text-lg text-[#000000]">Description</h3>
                <p className="text-sm leading-relaxed text-[#000000]/65">
                  {product.description}
                </p>
              </div>
            )}

            {/* Specifications */}
            <div className="flex flex-col gap-3">
              <h3 className="font-serif text-lg text-[#000000]">Specifications</h3>
              <dl className="flex flex-col gap-2.5">
                {product.material && (
                  <div className="flex items-center justify-between border-b border-[#000000]/8 pb-2">
                    <dt className="text-sm text-[#000000]/45">Fragrance Notes</dt>
                    <dd className="text-sm font-medium text-[#000000]">{product.material}</dd>
                  </div>
                )}
                {product.care && (
                  <div className="flex items-center justify-between border-b border-[#000000]/8 pb-2">
                    <dt className="text-sm text-[#000000]/45">Care</dt>
                    <dd className="text-sm font-medium text-[#000000]">{product.care}</dd>
                  </div>
                )}
                {product.category && (
                  <div className="flex items-center justify-between border-b border-[#000000]/8 pb-2">
                    <dt className="text-sm text-[#000000]/45">Category</dt>
                    <dd className="text-sm font-medium text-[#000000]">{product.category}</dd>
                  </div>
                )}
                {product.warranty && (
                  <div className="flex items-center justify-between border-b border-[#000000]/8 pb-2">
                    <dt className="text-sm text-[#000000]/45">Warranty</dt>
                    <dd className="text-sm font-medium text-[#000000]">{product.warranty}</dd>
                  </div>
                )}
              </dl>
            </div>
          </div>
        </div>

        {/* ─── Reviews (full width, own breathing room) ────────────────── */}
        <div className="mt-16 border-t border-[#000000]/10 pt-14 sm:mt-20 sm:pt-16">
          <ReviewsSection productId={product.id} isAuthenticated={isAuthenticated} />
        </div>
      </div>
    </section>
  );
};

export default ProductDetails;