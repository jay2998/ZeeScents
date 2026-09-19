import { useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  Banknote,
  CheckCircle2,
  Copy,
  Lock,
  Smartphone,
  Truck,
  UploadCloud,
} from "lucide-react";
import { placeOrderThunk } from "../features/orders/ordersThunks";
import {
  getPaymentAccountsRequest,
  submitPaymentProofRequest,
} from "../api/ordersApi";
import { validatePromoRequest } from "../api/promotionsApi";
import { formatPrice } from "../utils/price";
import { resolveImg } from "../utils/resolveImg";
import FramedImage from "../components/ui/FramedImage";
import { useShipping } from "../utils/shipping";
import PageHeader from "../components/layout/PageHeader";

const Checkout = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const items = useSelector((state) => state.cart?.items) || [];

  const [contact, setContact] = useState({ email: "" });

  const [address, setAddress] = useState({
    fullName: "",
    phone: "",
    street: "",
    city: "",
    postalCode: "",
    country: "Pakistan",
  });

  const [paymentMethod, setPaymentMethod] = useState("cod");

  const [accounts, setAccounts] = useState({
    jazzcash: null,
    easypaisa: null,
  });

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  // One idempotency key per checkout visit, reused if "Place order" is
  // pressed again (double click, retry after a dropped connection) — the
  // server then returns the order it already placed instead of a second one.
  const [checkoutKey] = useState(() =>
    globalThis.crypto?.randomUUID?.() ||
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
  );

  const [pendingOrder, setPendingOrder] = useState(null);
  const [transactionId, setTransactionId] = useState("");
  const [receipt, setReceipt] = useState(null);
  const [proofSubmitting, setProofSubmitting] = useState(false);
  const [proofError, setProofError] = useState("");

  // Shown after "Place Order" is clicked, before the order is actually
  // submitted — lets the customer double-check items, address and total.
  const [showPreview, setShowPreview] = useState(false);

  // Promo
  const [appliedPromo, setAppliedPromo] = useState(
    location.state?.appliedPromo || null
  );
  const [promoInput, setPromoInput] = useState("");
  const [promoError, setPromoError] = useState("");
  const [promoChecking, setPromoChecking] = useState(false);

  useEffect(() => {
    getPaymentAccountsRequest()
      .then((data) => setAccounts(data))
      .catch(() =>
        setAccounts({
          jazzcash: null,
          easypaisa: null,
        })
      );
  }, []);

  const methodAvailable = (id) =>
    id === "cod" || Boolean(accounts[id]?.number);

  const methods = [
    ["jazzcash", "JazzCash", Smartphone],
    ["easypaisa", "Easypaisa", Smartphone],
    ["cod", "Cash on Delivery", Banknote],
  ].filter(([id]) => methodAvailable(id));

  const subtotal = items.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity,
    0
  );

  // Shipping is admin-configurable; shared with the bag and cart drawer.
  const { cost: shippingCost } = useShipping(subtotal);

  const discount = appliedPromo?.discount || 0;

  const total = Math.max(subtotal + shippingCost - discount, 0);

  // FIXED: no event parameter because this is no longer a form submit
  const applyPromo = async () => {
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

      setPromoError(
        error.response?.data?.message || "That code isn't valid."
      );
    } finally {
      setPromoChecking(false);
    }
  };

  // Step 1: the form's submit just opens the review preview — nothing is
  // sent to the server yet. Native HTML5 "required" validation still runs
  // before this fires, so the preview only opens once the form is valid.
  const openPreview = (event) => {
    event.preventDefault();
    setSubmitError("");
    setShowPreview(true);
  };

  // Step 2: the customer confirms in the preview — this is what actually
  // places the order.
  const confirmOrder = async () => {
    setSubmitting(true);
    setSubmitError("");

    try {
      const result = await dispatch(
        placeOrderThunk({
          email: contact.email.trim(),
          shipping_address: address,
          payment_method: paymentMethod,
          promo_code: appliedPromo?.code || undefined,
          idempotencyKey: checkoutKey,

          clientOrder: {
            id: null,
            date: new Date().toISOString(),
            status: "Processing",
            items,
            contact,
            address,
            shippingMethod: "standard",
            paymentMethod,
            total,
          },
        })
      ).unwrap();

      setShowPreview(false);

      if (paymentMethod === "cod") {
        navigate("/order-success/" + result.orderId);
        return;
      }

      setPendingOrder({
        orderId: result.orderId,
        paymentToken: result.payment.token,
        method: paymentMethod,
        total,
      });
    } catch (error) {
      // This checkout already produced an order (e.g. the first response was
      // lost) — take the shopper to it rather than showing an error.
      if (error?.orderId) {
        setShowPreview(false);
        navigate("/order-success/" + error.orderId);
        return;
      }
      setSubmitError(
        error?.message ||
          "We could not place your order. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const submitProof = async (event) => {
    event.preventDefault();

    setProofError("");

    if (!receipt) {
      setProofError("Upload a screenshot of your payment.");
      return;
    }

    setProofSubmitting(true);

    try {
      await submitPaymentProofRequest(pendingOrder.orderId, {
        paymentToken: pendingOrder.paymentToken,
        transactionId,
        receipt,
      });

      navigate("/order-success/" + pendingOrder.orderId);
    } catch (error) {
      setProofError(
        error?.response?.data?.message ||
          "We could not record your payment details. Please try again."
      );
    } finally {
      setProofSubmitting(false);
    }
  };

  const copyNumber = (number) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(number).catch(() => {});
    }
  };

  if (!items.length && !pendingOrder) {
    return (
      <section className="flex min-h-[70vh] flex-col items-center justify-center gap-4 bg-white px-6 text-center">
        <p className="text-xl font-semibold">Your bag is empty</p>

        <Link
          to="/shops"
          className="rounded-full bg-black px-7 py-3 text-sm font-medium text-white"
        >
          Browse Shop
        </Link>
      </section>
    );
  }

  if (pendingOrder) {
    const account = accounts[pendingOrder.method];

    const label =
      pendingOrder.method === "jazzcash"
        ? "JazzCash"
        : "Easypaisa";

    return (
      <section className="page-section min-h-screen bg-white">
        <div className="page-inner max-w-2xl">
          <PageHeader
            eyebrow="Payment"
            breadcrumbs={[{ label: "Bag", to: "/cart" }, { label: "Checkout" }, { label: "Payment" }]}
            title="Complete your transfer"
            subtitle={`Order #${pendingOrder.orderId} is reserved. Send ${formatPrice(
              pendingOrder.total
            )} via ${label}, then upload a screenshot of the payment so we can confirm it.`}
          />

          <div className="mb-6 flex items-center justify-between rounded-xl bg-[#f8f8f8] p-5">
            <div>
              <p className="text-xs uppercase tracking-[.12em] text-black/40">
                {label} account
              </p>

              <p className="mt-1 font-mono text-lg font-semibold">
                {account?.number || "Not configured yet"}
              </p>

              {account?.name && (
                <p className="text-sm text-black/60">
                  {account.name}
                </p>
              )}
            </div>

            {account?.number && (
              <button
                type="button"
                onClick={() => copyNumber(account.number)}
                className="flex items-center gap-1.5 rounded-full border border-black/10 px-3 py-2 text-xs font-medium hover:bg-black/5"
              >
                <Copy size={13} />
                Copy
              </button>
            )}
          </div>

          <form
            onSubmit={submitProof}
            className="flex flex-col gap-4"
          >
            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium">
                Payment screenshot
              </span>

              <div className="flex items-center gap-3 rounded-xl border border-dashed border-black/15 bg-[#f8f8f8] px-4 py-3 text-sm text-black/60">
                <UploadCloud size={16} />

                <input
                  required
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    setReceipt(e.target.files?.[0] || null)
                  }
                  className="w-full text-xs file:mr-3 file:rounded-full file:border-0 file:bg-black file:px-3 file:py-1.5 file:text-xs file:text-white"
                />
              </div>

              {receipt && (
                <span className="flex items-center gap-1 text-xs text-emerald-700">
                  <CheckCircle2 size={13} />
                  {receipt.name}
                </span>
              )}
            </label>

            <label className="flex flex-col gap-1.5 text-sm">
              <span className="font-medium">
                Transaction ID{" "}
                <span className="font-normal text-black/40">
                  (optional)
                </span>
              </span>

              <input
                value={transactionId}
                onChange={(e) =>
                  setTransactionId(e.target.value)
                }
                placeholder="e.g. TXN123456789"
                className="rounded-xl border border-black/10 bg-[#f8f8f8] px-4 py-3 text-sm outline-none focus:border-black/30"
              />
            </label>

            <button
              type="submit"
              disabled={proofSubmitting}
              className="mt-2 w-full rounded-xl bg-black py-3.5 text-sm font-medium text-white disabled:opacity-60"
            >
              {proofSubmitting
                ? "Submitting..."
                : "Submit payment details"}
            </button>

            {proofError && (
              <p
                role="alert"
                className="text-center text-xs text-red-600"
              >
                {proofError}
              </p>
            )}

            <p className="text-center text-xs text-black/40">
              We'll confirm your payment and start processing your
              order, usually within a few hours.
            </p>
          </form>
        </div>
      </section>
    );
  }

  const field = (name, placeholder, span = "", type = "text") => (
    <input
      required
      type={type}
      inputMode={type === "tel" ? "tel" : undefined}
      autoComplete={type === "tel" ? "tel" : undefined}
      minLength={type === "tel" ? 10 : undefined}
      name={name}
      placeholder={placeholder}
      value={address[name]}
      onChange={(e) =>
        setAddress({
          ...address,
          [name]: e.target.value,
        })
      }
      className={
        "rounded-xl border border-black/10 bg-[#f8f8f8] px-4 py-3 text-sm outline-none focus:border-black/30 " +
        span
      }
    />
  );

  const paymentDescription = () => {
    if (paymentMethod === "cod") {
      return "Pay cash when your order arrives.";
    }

    const label =
      paymentMethod === "jazzcash"
        ? "JazzCash"
        : "Easypaisa";

    return `After placing your order, we'll show you our ${label} account number to send payment to. You'll confirm the transaction ID on the next step.`;
  };

  return (
    <section className="page-section min-h-screen bg-white">
      <div className="page-inner">
        <PageHeader
          eyebrow="Checkout"
          breadcrumbs={[{ label: "Bag", to: "/cart" }, { label: "Checkout" }]}
          title="Checkout"
          subtitle="Enter your details and complete your order."
        />

        {/* MAIN CHECKOUT FORM */}
        <form
          onSubmit={openPreview}
          className="flex flex-col gap-10 lg:flex-row"
        >
          <div className="flex flex-1 flex-col gap-8">
            {/* Contact */}
            <div>
              <h2 className="mb-4 text-sm font-semibold uppercase tracking-[.12em] text-black/50">
                Contact
              </h2>

              <input
                required
                type="email"
                placeholder="you@example.com"
                value={contact.email}
                onChange={(e) =>
                  setContact({ email: e.target.value })
                }
                className="w-full rounded-xl border border-black/10 bg-[#f8f8f8] px-4 py-3 text-sm outline-none"
              />
            </div>

            {/* Shipping Address */}
            <div>
              <h2 className="mb-4 text-sm font-semibold uppercase tracking-[.12em] text-black/50">
                Shipping address
              </h2>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {field(
                  "fullName",
                  "Full name",
                  "sm:col-span-2"
                )}

                {field(
                  "phone",
                  "Phone number (e.g. 0300 1234567)",
                  "sm:col-span-2",
                  "tel"
                )}

                {field(
                  "street",
                  "Street address",
                  "sm:col-span-2"
                )}

                {field("city", "City")}

                {field("postalCode", "Postal code")}

                {field(
                  "country",
                  "Country",
                  "sm:col-span-2"
                )}
              </div>
            </div>

            {/* Shipping Method */}
            <div>
              <h2 className="mb-4 text-sm font-semibold uppercase tracking-[.12em] text-black/50">
                Shipping method
              </h2>

              <div className="flex items-center justify-between rounded-xl border border-black bg-black/5 px-4 py-3.5">
                <span className="flex items-center gap-3">
                  <Truck size={18} />

                  <span>
                    <b className="block text-sm">
                      Standard Shipping
                    </b>

                    <small className="text-black/50">
                      5–7 business days
                    </small>
                  </span>
                </span>

                <b>
                  {shippingCost === 0
                    ? "Free"
                    : formatPrice(shippingCost)}
                </b>
              </div>
            </div>

            {/* Payment */}
            <div>
              <h2 className="mb-4 text-sm font-semibold uppercase tracking-[.12em] text-black/50">
                Payment
              </h2>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {methods.map(([id, label, Icon]) => (
                  <button
                    type="button"
                    key={id}
                    onClick={() => setPaymentMethod(id)}
                    className={
                      "flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-medium " +
                      (paymentMethod === id
                        ? "border-black bg-black/5"
                        : "border-black/10 text-black/60")
                    }
                  >
                    <Icon size={16} />
                    {label}
                  </button>
                ))}
              </div>

              <p className="mt-4 rounded-xl bg-[#f8f8f8] p-4 text-sm text-black/60">
                {paymentDescription()}
              </p>

              <p className="mt-3 flex items-center gap-1.5 text-xs text-black/40">
                <Lock size={12} />
                No card details are ever collected — transfers go
                straight to our verified account.
              </p>
            </div>
          </div>

          {/* ORDER SUMMARY */}
          <aside className="w-full shrink-0 lg:w-[360px]">
            <div className="sticky top-24 flex flex-col gap-5 rounded-2xl bg-[#f8f8f8] p-6">
              <h2 className="text-lg font-semibold">
                Order Summary
              </h2>

              <div className="flex max-h-64 flex-col gap-4 overflow-y-auto">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="flex gap-3"
                  >
                    <FramedImage
                      src={resolveImg(item.image_url || item.image)}
                      alt={item.name || item.title}
                      depth={false}
                      className="h-16 w-14 shrink-0 rounded-lg bg-[#ededed]"
                    />

                    <div className="flex flex-1 items-center justify-between">
                      <div>
                        <p className="text-sm">
                          {item.name || item.title} ×{" "}
                          {item.quantity}
                        </p>
                        {item.has_discount && (
                          <p className="mt-0.5 flex items-center gap-1.5 text-xs tabular-nums text-black/45">
                            <span>{formatPrice(item.price)} each</span>
                            <span className="text-black/30 line-through">{formatPrice(item.original_price)}</span>
                          </p>
                        )}
                      </div>

                      <b className="text-sm">
                        {formatPrice(
                          item.price * item.quantity
                        )}
                      </b>
                    </div>
                  </div>
                ))}
              </div>

              {/* PROMO - NOT A FORM ANYMORE */}
              <div className="flex flex-col gap-2">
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
                    type="button"
                    onClick={applyPromo}
                    disabled={promoChecking}
                    className="rounded-xl bg-black px-4 py-2.5 text-sm font-medium text-white hover:bg-black/90 disabled:opacity-50"
                  >
                    {promoChecking
                      ? "Checking…"
                      : "Apply"}
                  </button>
                </div>

                {promoError && (
                  <p className="text-xs text-red-500">
                    {promoError}
                  </p>
                )}

                {appliedPromo && (
                  <p className="text-xs text-[#8a7148]">
                    Code {appliedPromo.code} applied
                  </p>
                )}
              </div>

              {/* TOTALS */}
              <div className="flex flex-col gap-2 border-t border-black/10 pt-4 text-sm">
                <div className="flex justify-between text-black/70">
                  <span>Subtotal</span>
                  <span>{formatPrice(subtotal)}</span>
                </div>

                {appliedPromo && (
                  <div className="flex justify-between text-[#8a7148]">
                    <span>Discount</span>
                    <span>
                      -{formatPrice(discount)}
                    </span>
                  </div>
                )}

                <div className="flex justify-between text-black/70">
                  <span>Standard shipping</span>
                  <span>
                    {shippingCost === 0
                      ? "Free"
                      : formatPrice(shippingCost)}
                  </span>
                </div>

                <div className="mt-2 flex justify-between border-t border-black/10 pt-3 text-base font-semibold">
                  <span>Total</span>
                  <span>{formatPrice(total)}</span>
                </div>
              </div>

              {/* MAIN FORM SUBMIT — opens the review preview; the order is
                  only actually placed when the customer confirms there. */}
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-black py-3.5 text-sm font-medium text-white disabled:opacity-60"
              >
                {paymentMethod === "cod"
                  ? "Place Order"
                  : "Continue to Payment Details"}
              </button>
            </div>
          </aside>
        </form>
      </div>

      {showPreview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-preview-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          onClick={() => !submitting && setShowPreview(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full flex-col rounded-t-2xl bg-white sm:max-w-lg sm:rounded-2xl"
          >
            <div className="flex items-center justify-between border-b border-black/10 px-6 py-5">
              <h2 id="order-preview-title" className="text-lg font-semibold">
                Review your order
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setShowPreview(false)}
                disabled={submitting}
                className="text-black/40 transition hover:text-black disabled:opacity-40"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              <p className="mb-3 text-xs font-semibold uppercase tracking-[.12em] text-black/40">
                {items.length} {items.length === 1 ? "item" : "items"}
              </p>

              <div className="flex flex-col gap-4">
                {items.map((item) => (
                  <div key={item.id} className="flex gap-3">
                    <FramedImage
                      src={resolveImg(item.image_url || item.image)}
                      alt={item.name || item.title}
                      depth={false}
                      className="h-16 w-14 shrink-0 rounded-lg bg-[#ededed]"
                    />
                    <div className="flex flex-1 items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium">{item.name || item.title}</p>
                        <p className="mt-0.5 text-xs text-black/50">Qty: {item.quantity}</p>
                        {item.has_discount && (
                          <p className="mt-0.5 flex items-center gap-1.5 text-xs tabular-nums text-black/45">
                            <span>{formatPrice(item.price)} each</span>
                            <span className="text-black/30 line-through">{formatPrice(item.original_price)}</span>
                          </p>
                        )}
                      </div>
                      <b className="shrink-0 text-sm tabular-nums">{formatPrice(item.price * item.quantity)}</b>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-6 flex flex-col gap-3 border-t border-black/10 pt-5 text-sm">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[.12em] text-black/40">Contact</p>
                  <p className="mt-1 text-black/80">{contact.email}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[.12em] text-black/40">Shipping to</p>
                  <p className="mt-1 text-black/80">
                    {address.fullName}, {address.street}, {address.city}
                    {address.postalCode ? ` ${address.postalCode}` : ""}, {address.country}
                  </p>
                  <p className="mt-1 text-black/80">{address.phone}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[.12em] text-black/40">Payment method</p>
                  <p className="mt-1 text-black/80">
                    {paymentMethod === "cod" ? "Cash on Delivery" : paymentMethod === "jazzcash" ? "JazzCash" : "Easypaisa"}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-col gap-2 border-t border-black/10 pt-4 text-sm">
                <div className="flex justify-between text-black/70">
                  <span>Subtotal</span>
                  <span>{formatPrice(subtotal)}</span>
                </div>
                {appliedPromo && (
                  <div className="flex justify-between text-[#8a7148]">
                    <span>Discount</span>
                    <span>-{formatPrice(discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-black/70">
                  <span>Standard shipping</span>
                  <span>{shippingCost === 0 ? "Free" : formatPrice(shippingCost)}</span>
                </div>
                <div className="mt-2 flex justify-between border-t border-black/10 pt-3 text-base font-semibold">
                  <span>Total</span>
                  <span>{formatPrice(total)}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2 border-t border-black/10 px-6 py-5 sm:flex-row-reverse">
              <button
                type="button"
                onClick={confirmOrder}
                disabled={submitting}
                className="w-full rounded-xl bg-black py-3.5 text-sm font-medium text-white disabled:opacity-60 sm:flex-1"
              >
                {submitting ? "Placing order..." : "Confirm & place order"}
              </button>
              <button
                type="button"
                onClick={() => setShowPreview(false)}
                disabled={submitting}
                className="w-full rounded-xl border border-black/10 py-3.5 text-sm font-medium text-black/70 hover:bg-black/5 disabled:opacity-60 sm:flex-1"
              >
                Edit order
              </button>
            </div>

            {submitError && (
              <p role="alert" className="px-6 pb-4 text-center text-xs text-red-600">
                {submitError}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

export default Checkout;