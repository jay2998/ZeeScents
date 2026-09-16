import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { Banknote, Lock, Smartphone, Truck } from "lucide-react";
import { placeOrderThunk } from "../features/orders/ordersThunks";
import { initiatePaymentRequest } from "../api/ordersApi";
import { formatPrice } from "../utils/price";

const SHIPPING_COST = 200;
const redirectToGateway = ({ endpoint, fields }) => {
  const form = document.createElement("form");
  form.method = "POST"; form.action = endpoint;
  Object.entries(fields).forEach(([name, value]) => { const input = document.createElement("input"); input.type = "hidden"; input.name = name; input.value = value; form.appendChild(input); });
  document.body.appendChild(form); form.submit();
};

const Checkout = () => {
  const dispatch = useDispatch(); const navigate = useNavigate();
  const items = useSelector((state) => state.cart?.items) || [];
  const [contact, setContact] = useState({ email: "" });
  const [address, setAddress] = useState({ fullName: "", street: "", city: "", postalCode: "", country: "Pakistan" });
  const [paymentMethod, setPaymentMethod] = useState("jazzcash");
  const [submitting, setSubmitting] = useState(false); const [submitError, setSubmitError] = useState("");
  const subtotal = items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0);
  const total = subtotal + SHIPPING_COST;
  const placeOrder = async (event) => {
    event.preventDefault(); setSubmitting(true); setSubmitError("");
    try {
      const result = await dispatch(placeOrderThunk({ email: contact.email.trim(), shipping_address: address, payment_method: paymentMethod, clientOrder: { id: null, date: new Date().toISOString(), status: "Processing", items, contact, address, shippingMethod: "standard", paymentMethod, total } })).unwrap();
      if (paymentMethod === "cod") { navigate("/order-success/" + result.orderId); return; }
      redirectToGateway(await initiatePaymentRequest(result.orderId, result.payment.token));
    } catch (error) { setSubmitError(error?.message || "We could not start your payment. Please try again."); } finally { setSubmitting(false); }
  };
  if (!items.length) return <section className="flex min-h-[70vh] flex-col items-center justify-center gap-4 bg-white px-6 text-center"><p className="text-xl font-semibold">Your bag is empty</p><Link to="/shops" className="rounded-full bg-black px-7 py-3 text-sm font-medium text-white">Browse Shop</Link></section>;
  const field = (name, placeholder, span = "") => <input required name={name} placeholder={placeholder} value={address[name]} onChange={(e) => setAddress({ ...address, [name]: e.target.value })} className={"rounded-xl border border-black/10 bg-[#f8f8f8] px-4 py-3 text-sm outline-none focus:border-black/30 " + span}/>;
  return <section className="min-h-screen bg-white px-4 py-10 sm:px-8 md:px-12 lg:px-20 xl:px-28"><div className="mx-auto max-w-6xl"><h1 className="mb-8 text-3xl font-semibold">Checkout</h1><form onSubmit={placeOrder} className="flex flex-col gap-10 lg:flex-row">
    <div className="flex flex-1 flex-col gap-8">
      <div><h2 className="mb-4 text-sm font-semibold uppercase tracking-[.12em] text-black/50">Contact</h2><input required type="email" placeholder="you@example.com" value={contact.email} onChange={(e) => setContact({ email: e.target.value })} className="w-full rounded-xl border border-black/10 bg-[#f8f8f8] px-4 py-3 text-sm outline-none"/></div>
      <div><h2 className="mb-4 text-sm font-semibold uppercase tracking-[.12em] text-black/50">Shipping address</h2><div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{field("fullName", "Full name", "sm:col-span-2")}{field("street", "Street address", "sm:col-span-2")}{field("city", "City")}{field("postalCode", "Postal code")}{field("country", "Country", "sm:col-span-2")}</div></div>
      <div><h2 className="mb-4 text-sm font-semibold uppercase tracking-[.12em] text-black/50">Shipping method</h2><div className="flex items-center justify-between rounded-xl border border-black bg-black/5 px-4 py-3.5"><span className="flex items-center gap-3"><Truck size={18}/><span><b className="block text-sm">Standard Shipping</b><small className="text-black/50">5–7 business days</small></span></span><b>{formatPrice(SHIPPING_COST)}</b></div></div>
      <div><h2 className="mb-4 text-sm font-semibold uppercase tracking-[.12em] text-black/50">Payment</h2><div className="grid grid-cols-1 gap-3 sm:grid-cols-3">{[["jazzcash", "JazzCash", Smartphone], ["easypaisa", "Easypaisa", Smartphone], ["cod", "Cash on Delivery", Banknote]].map(([id, label, Icon]) => <button type="button" key={id} onClick={() => setPaymentMethod(id)} className={"flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-medium " + (paymentMethod === id ? "border-black bg-black/5" : "border-black/10 text-black/60")}><Icon size={16}/>{label}</button>)}</div><p className="mt-4 rounded-xl bg-[#f8f8f8] p-4 text-sm text-black/60">{paymentMethod === "cod" ? "Pay cash when your order arrives." : "You will be redirected securely to " + (paymentMethod === "jazzcash" ? "JazzCash" : "Easypaisa") + " to complete payment."}</p><p className="mt-3 flex items-center gap-1.5 text-xs text-black/40"><Lock size={12}/> Payment details are entered on the provider’s secure page.</p></div>
    </div>
    <aside className="w-full shrink-0 lg:w-[360px]"><div className="sticky top-24 flex flex-col gap-5 rounded-2xl bg-[#f8f8f8] p-6"><h2 className="text-lg font-semibold">Order Summary</h2><div className="flex max-h-64 flex-col gap-4 overflow-y-auto">{items.map((item) => <div key={item.id} className="flex gap-3"><img src={item.image_url || item.image} alt={item.name || item.title} className="h-16 w-14 rounded-lg object-cover"/><div className="flex flex-1 items-center justify-between"><p className="text-sm">{item.name || item.title} × {item.quantity}</p><b className="text-sm">{formatPrice(item.price * item.quantity)}</b></div></div>)}</div><div className="flex flex-col gap-2 border-t border-black/10 pt-4 text-sm"><div className="flex justify-between text-black/70"><span>Subtotal</span><span>{formatPrice(subtotal)}</span></div><div className="flex justify-between text-black/70"><span>Standard shipping</span><span>{formatPrice(SHIPPING_COST)}</span></div><div className="mt-2 flex justify-between border-t border-black/10 pt-3 text-base font-semibold"><span>Total</span><span>{formatPrice(total)}</span></div></div><button type="submit" disabled={submitting} className="w-full rounded-xl bg-black py-3.5 text-sm font-medium text-white disabled:opacity-60">{submitting ? "Starting payment..." : paymentMethod === "cod" ? "Place Order" : "Continue to Payment"}</button>{submitError && <p role="alert" className="text-center text-xs text-red-600">{submitError}</p>}</div></aside>
  </form></div></section>;
};
export default Checkout;
