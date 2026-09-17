import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { Minus, Plus, Trash2, ShoppingBag } from "lucide-react";

import { removeFromCartThunk as removeFromCart, updateQuantityThunk } from "../features/cart/cartThunks";
import { validatePromoRequest } from "../api/promotionsApi";

import { formatPrice } from "../utils/price";
import PageHeader from "../components/layout/PageHeader";

const FREE_SHIPPING_THRESHOLD = 150;

const CartPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const items = useSelector((state) => state.cart?.items) || [];

  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState(null); // { code, discount, discount_type, discount_value }
  const [promoError, setPromoError] = useState("");
  const [promoChecking, setPromoChecking] = useState(false);

  const subtotal = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const discount = appliedPromo?.discount || 0;

  const shipping =
    subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD
      ? 0
      : 9.95;

  const total = Math.max(
    subtotal - discount + shipping,
    0
  );

  const amountToFreeShipping = Math.max(
    FREE_SHIPPING_THRESHOLD - subtotal,
    0
  );

  const progressPct = Math.min(
    (subtotal / FREE_SHIPPING_THRESHOLD) * 100,
    100
  );

  const handleApplyPromo = async (e) => {
    e.preventDefault();

    const code = promoInput.trim().toUpperCase();
    if (!code) return;

    setPromoChecking(true);
    setPromoError("");
    try {
      const result = await validatePromoRequest(code, subtotal);
      setAppliedPromo({
        code: result.promo_code,
        discount: result.discount,
        discount_type: result.discount_type,
        discount_value: result.discount_value,
      });
    } catch (error) {
      setAppliedPromo(null);
      setPromoError(error.response?.data?.message || "That code isn't valid.");
    } finally {
      setPromoChecking(false);
    }
  };

  // =========================
  // EMPTY CART
  // =========================

  if (items.length === 0) {
    return (
      <section className="flex min-h-[70vh] flex-col items-center justify-center gap-4 bg-white px-6 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#eeeeee]">
          <ShoppingBag
            size={26}
            className="text-black/40"
          />
        </div>

        <p className="text-xl font-semibold text-black">
          Your bag is empty
        </p>

        <p className="max-w-xs text-sm text-black/50">
          Looks like you haven't added anything yet.
          Explore the collection to find something
          you'll love.
        </p>

        <Link
          to="/shops"
          className="mt-2 inline-flex items-center justify-center rounded-full bg-black px-7 py-3 text-sm font-medium text-white transition hover:bg-black/90"
        >
          Continue Shopping
        </Link>
      </section>
    );
  }

  // =========================
  // CART
  // =========================

  return (
    <section className="page-section min-h-screen bg-white">
      <div className="page-inner">

        <PageHeader
          eyebrow="Bag"
          title="Your Bag"
          subtitle="Review your pieces, apply a code, and continue to checkout."
        />

        {/* Free Shipping Progress */}

        <div className="mb-8 rounded-2xl bg-[#f8f8f8] p-5">
          {amountToFreeShipping > 0 ? (
            <p className="mb-3 text-sm text-black/70">
              Add{" "}
              <span className="font-semibold text-black">
                {formatPrice(amountToFreeShipping)}
              </span>{" "}
              more to unlock free shipping.
            </p>
          ) : (
            <p className="mb-3 text-sm font-medium text-black">
              You've unlocked free shipping!
            </p>
          )}

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10">
            <div
              className="h-full rounded-full bg-[#c9a96e] transition-all duration-500"
              style={{
                width: `${progressPct}%`,
              }}
            />
          </div>
        </div>

        <div className="flex flex-col gap-10 lg:flex-row">

          {/* =========================
              ITEMS
          ========================= */}

          <div className="flex-1 divide-y divide-black/8">

            {items.map((item) => (
              <div
                key={`${item.id}-${item.size ?? ""}-${item.color ?? ""}`}
                className="flex gap-4 py-6 first:pt-0"
              >
                <img
                  src={(item.image_url || item.image)}
                  alt={(item.name || item.title)}
                  className="h-28 w-24 shrink-0 rounded-xl object-cover"
                />

                <div className="flex flex-1 flex-col justify-between">

                  {/* Product Information */}

                  <div className="flex items-start justify-between gap-3">

                    <div>
                      <p className="font-medium text-black">
                        {(item.name || item.title)}
                      </p>

                      {item.size && (
                        <p className="mt-1 text-xs text-black/50">
                          Size: {item.size}
                        </p>
                      )}

                      {item.color && (
                        <p className="text-xs text-black/50">
                          Color: {item.color}
                        </p>
                      )}
                    </div>

                    {/* Remove */}

                    <button
                      type="button"
                      aria-label="Remove item"
                      onClick={() =>
                        dispatch(removeFromCart(item.id))
                      }
                      className="text-black/40 transition hover:text-black"
                    >
                      <Trash2 size={17} />
                    </button>

                  </div>

                  {/* Quantity + Price */}

                  <div className="flex items-center justify-between">

                    <div className="flex items-center gap-3 rounded-full border border-black/10 px-2.5 py-1.5">

                      {/* Decrease */}

                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() => dispatch(updateQuantityThunk({ itemId: item.id, quantity: item.quantity - 1 }))}
                        className="text-black/60 hover:text-black"
                      >
                        <Minus size={14} />
                      </button>

                      {/* Quantity */}

                      <span className="font-price text-sm font-medium tabular-nums text-black">
                        {item.quantity}
                      </span>

                      {/* Increase */}

                      <button
                        type="button"
                        aria-label="Increase quantity"
                        onClick={() => dispatch(updateQuantityThunk({ itemId: item.id, quantity: item.quantity + 1 }))}
                        className="text-black/60 hover:text-black"
                      >
                        <Plus size={14} />
                      </button>

                    </div>

                    {/* Item Total */}

                    <p className="font-price text-sm font-semibold tabular-nums text-black">
                      {formatPrice(
                        item.price * item.quantity
                      )}
                    </p>

                  </div>
                </div>
              </div>
            ))}

          </div>

          {/* =========================
              ORDER SUMMARY
          ========================= */}

          <div className="w-full shrink-0 lg:w-[360px]">

            <div className="sticky top-24 flex flex-col gap-5 rounded-2xl bg-[#f8f8f8] p-6">

              <h2 className="text-lg font-semibold text-black">
                Order Summary
              </h2>

              {/* Promo */}

              <form
                onSubmit={handleApplyPromo}
                className="flex flex-col gap-2"
              >
                <div className="flex gap-2">

                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) =>
                      setPromoInput(e.target.value)
                    }
                    placeholder="Promo code"
                    className="flex-1 rounded-xl border border-black/10 bg-white px-4 py-2.5 text-sm text-black outline-none focus:border-black/30"
                  />

                  <button
                    type="submit"
                    disabled={promoChecking}
                    className="rounded-xl bg-black px-4 py-2.5 text-sm font-medium text-white hover:bg-black/90 disabled:opacity-50"
                  >
                    {promoChecking ? "Checking…" : "Apply"}
                  </button>

                </div>

                {promoError && (
                  <p className="text-xs text-red-500">
                    {promoError}
                  </p>
                )}

                {appliedPromo && (
                  <p className="text-xs text-[#8a7148]">
                    Code {appliedPromo.code} applied (
                    {appliedPromo.discount_type === "percentage"
                      ? `${appliedPromo.discount_value}% off`
                      : `${formatPrice(appliedPromo.discount_value)} off`}
                    )
                  </p>
                )}

                <p className="text-[11px] text-black/35">
                  Have a promo code? Enter it above.
                </p>
              </form>

              {/* Price Breakdown */}

              <div className="flex flex-col gap-2 border-t border-black/10 pt-4 text-sm">

                <div className="flex justify-between text-black/70">
                  <span>Subtotal</span>

                  <span className="tabular-nums">
                    {formatPrice(subtotal)}
                  </span>
                </div>

                {appliedPromo && (
                  <div className="flex justify-between text-[#8a7148]">
                    <span>Discount</span>

                    <span className="tabular-nums">
                      -{formatPrice(discount)}
                    </span>
                  </div>
                )}

                <div className="flex justify-between text-black/70">
                  <span>Shipping</span>

                  <span className="tabular-nums">
                    {shipping === 0
                      ? "Free"
                      : formatPrice(shipping)}
                  </span>
                </div>

                <div className="mt-2 flex justify-between border-t border-black/10 pt-3 text-base font-semibold text-black">
                  <span>Total</span>

                  <span className="tabular-nums">
                    {formatPrice(total)}
                  </span>
                </div>

              </div>

              {/* Checkout */}

              <button
                type="button"
                onClick={() => navigate("/checkout", { state: { appliedPromo } })}
                className="mt-2 w-full rounded-xl bg-black py-3.5 text-sm font-medium text-white transition hover:bg-black/90"
              >
                Proceed to Checkout
              </button>

              {/* Continue Shopping */}

              <Link
                to="/shops"
                className="text-center text-sm text-black/50 underline hover:text-black"
              >
                Continue Shopping
              </Link>

            </div>
          </div>

        </div>
      </div>
    </section>
  );
};

export default CartPage;