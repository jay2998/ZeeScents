import { BrowserRouter, Route, Routes } from "react-router-dom";

import About from "./pages/About";
import Home from "./pages/Home";
import Shops from "./pages/Shops";
import MainLayout from "./components/layout/MainLayout";
import Contact from "./pages/Contact";
import ScrollToTop from "./components/ScrollToTop";
import ProductDetails from "./pages/ProductDetails";
import ProtectedRoute from "./components/protection/ProtectedRoute";
import Dashboard from "./components/user/Dashboard";
import AdminRoute from "./components/protection/AdminRoute";
import { AdminLayout, adminRouteChildren } from "./components/admin/adminRoutes";
import CartPage from "./pages/CartPage";
import Checkout from "./pages/Checkout";
import OrderSuccess from "./pages/OrderSuccess";
import Returns from "./pages/Returns";
import ReturnStatus from "./pages/ReturnStatus";
import Orders from "./pages/Orders";
import OrderDetail from "./pages/OrderDetail";
import Wishlist from "./pages/Wishlist";
import FAQ from "./pages/FAQ";
import ShippingReturns from "./pages/ShippingReturns";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import TermsOfService from "./pages/TermsOfService";
import CookieSettings from "./pages/CookieSettings";
import ResetPassword from "./pages/ResetPassword";
import NotFound from "./pages/NotFound";
import GoogleAuthCallback from "./pages/GoogleAuthCallback";

import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchProducts } from "./features/products/productsThunks";
import { fetchCart } from "./features/cart/cartThunks";
import { fetchCMSData, fetchStoreInfo } from "./features/site/siteThunks";
import { fetchWishlist } from "./features/wishlist/wishlistThunks";

const App = () => {
  const dispatch = useDispatch();
  const isAuthenticated = useSelector((state) => state.auth.isAuthenticated);

  useEffect(() => {
    dispatch(fetchProducts());
    dispatch(fetchCart());
    dispatch(fetchCMSData());
    dispatch(fetchStoreInfo());
  }, [dispatch]);

  // Separate effect keyed on auth state — the wishlist is only meaningful
  // (and only fetchable) once a user is logged in, and should re-sync
  // immediately after login rather than waiting for a page visit.
  useEffect(() => {
    if (isAuthenticated) dispatch(fetchWishlist());
  }, [isAuthenticated, dispatch]);
  return (
    <BrowserRouter>
    <ScrollToTop/>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/shops" element={<Shops />} />
          <Route path="/shop/:slug" element={<ProductDetails />} />
          <Route path='/contact' element={<Contact/>} />
          <Route path="/cart" element={<CartPage/>} />
          <Route path="/order-success/:orderId" element={<OrderSuccess/>} />
          <Route path="/returns" element={<Returns/>} />
          <Route path="/returns/:rma" element={<ReturnStatus/>} />
          <Route path="/wishlist" element={<Wishlist/>} />
          <Route path="/faq" element={<FAQ/>} />
          <Route path="/shipping-returns" element={<ShippingReturns/>} />
          <Route path="/privacy-policy" element={<PrivacyPolicy/>} />
          <Route path="/terms-of-service" element={<TermsOfService/>} />
          <Route path="/cookie-settings" element={<CookieSettings/>} />

          <Route path="/orders" element={
              <ProtectedRoute>
                <Orders/>
              </ProtectedRoute>
          }/>
          <Route path="/orders/:orderId" element={
              <ProtectedRoute>
                <OrderDetail/>
              </ProtectedRoute>
          }/>
        </Route>

        <Route path="/dashboard" element={
            <ProtectedRoute>
              <Dashboard/>
            </ProtectedRoute>
        }/>

        <Route path="/checkout" element={<Checkout/>} />
        <Route path="/reset-password" element={<ResetPassword/>} />
        <Route path="/auth/google/callback" element={<GoogleAuthCallback/>} />

        <Route path="/adminDashboard" element={<AdminRoute><AdminLayout /></AdminRoute>}>
          {adminRouteChildren.map((route) => (
            <Route key={route.path || "overview"} {...route} />
          ))}
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;
