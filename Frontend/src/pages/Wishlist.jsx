import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { Heart, Trash2 } from "lucide-react";

import { removeFromWishlist } from "../features/wishlist/wishlistSlice";
import { fetchWishlist, removeFromWishlistThunk } from "../features/wishlist/wishlistThunks";
import { addToCartThunk as addToCart } from "../features/cart/cartThunks";
import { openCart, openLogin } from "../store/slice/Uislice";
import { parsePrice, formatPrice } from "../utils/price";

const Wishlist = () => {
  const dispatch = useDispatch();
  const wishlistSlugs = useSelector((state) => state.wishlist?.items) || [];
  const allProducts = useSelector(state => state.products.items) || [];
  const wishlistProducts = allProducts.filter((p) => wishlistSlugs.includes(p.slug));

  const isAuthenticated = useSelector(state => state.auth.isAuthenticated);

  // Logged-in users' wishlists live on the server — pull the real list on
  // arrival so it reflects what was saved from any device/session, not
  // just whatever's cached in this browser's localStorage.
  useEffect(() => {
    if (isAuthenticated) dispatch(fetchWishlist());
  }, [isAuthenticated, dispatch]);

  const handleRemove = (product) => {
    if (isAuthenticated) {
      dispatch(removeFromWishlistThunk({ productId: product.id, slug: product.slug }));
    } else {
      dispatch(removeFromWishlist(product.slug));
    }
  };

  const handleMoveToBag = (product) => {
    if (!isAuthenticated) {
      dispatch(openLogin());
      return;
    }

    dispatch(
      addToCart({ productId: product.id, quantity: 1 }),
    );
    handleRemove(product);
    dispatch(openCart());
  };

  return (
    <section className="min-h-screen bg-white px-4 py-16 sm:px-8 md:px-12 lg:px-20 xl:px-28">
      <div className="mx-auto max-w-6xl">
        <h1 className="mb-8 text-[clamp(1.75rem,3vw,2.5rem)] font-semibold tracking-tight text-black">
          Your Wishlist
        </h1>

        {wishlistProducts.length === 0 ? (
          <div className="flex flex-col items-center gap-4 rounded-2xl bg-[#f8f8f8] py-20 text-center">
            <Heart size={28} className="text-black/30" />
            <p className="text-black/60">Nothing saved here yet.</p>
            <Link to="/shops" className="text-sm font-medium text-black underline">
              Discover pieces you'll love
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {wishlistProducts.map((product) => (
              <div key={product.slug} className="flex flex-col gap-3">
                <Link to={`/shop/${product.slug}`} className="relative block aspect-4/5 overflow-hidden rounded-2xl bg-[#ededed]">
                  <img src={product.image_url} alt={product.name} className="h-full w-full object-cover" />
                </Link>
                <div className="flex items-start justify-between gap-3 px-1">
                  <div className="min-w-0 flex-1">
                    <Link to={`/shop/${product.slug}`} className="truncate text-[15px] font-semibold text-black hover:underline">
                      {product.name}
                    </Link>
                    <p className="mt-1 font-price text-sm font-bold text-black">{formatPrice(parsePrice(product.price))}</p>
                  </div>
                  <button
                    aria-label="Remove from wishlist"
                    onClick={() => handleRemove(product)}
                    className="text-black/40 transition hover:text-black"
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
                <button
                  onClick={() => handleMoveToBag(product)}
                  className="mt-1 rounded-full bg-black py-2.5 text-sm font-medium text-white transition hover:bg-black/90"
                >
                  Move to Bag
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default Wishlist;
