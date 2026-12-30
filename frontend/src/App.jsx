import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import PublicOnlyRoute from "./components/auth/PublicOnlyRoute";
import RoleRoute from "./components/auth/RoleRoute";
import Footer from "./components/Footer";
import Header from "./components/Header";
import AuthLayout from "./components/layout/AuthLayout";
import { Spinner } from "./components/ui";
import HomePage from "./pages/HomePage";

// Loaded when first visited; only the landing page ships up front.
const AdminDashboardPage = lazy(() => import("./pages/admin/AdminDashboardPage"));
const AdminShopPage = lazy(() => import("./pages/admin/AdminShopPage"));
const ForgotPasswordPage = lazy(() => import("./pages/auth/ForgotPasswordPage"));
const LoginPage = lazy(() => import("./pages/auth/LoginPage"));
const RegisterPage = lazy(() => import("./pages/auth/RegisterPage"));
const ResetPasswordPage = lazy(() => import("./pages/auth/ResetPasswordPage"));
const ApplicationsPage = lazy(() => import("./pages/jobs/ApplicationsPage"));
const HiringPage = lazy(() => import("./pages/jobs/HiringPage"));
const JobDetailPage = lazy(() => import("./pages/jobs/JobDetailPage"));
const JobFormPage = lazy(() => import("./pages/jobs/JobFormPage"));
const JobsPage = lazy(() => import("./pages/jobs/JobsPage"));
const ListingDetailPage = lazy(() => import("./pages/marketplace/ListingDetailPage"));
const ListingsPage = lazy(() => import("./pages/marketplace/ListingsPage"));
const ShopPage = lazy(() => import("./pages/marketplace/ShopPage"));
const ShopsPage = lazy(() => import("./pages/marketplace/ShopsPage"));
const SearchPage = lazy(() => import("./pages/SearchPage"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));
const ConnectionsPage = lazy(() => import("./pages/people/ConnectionsPage"));
const PeoplePage = lazy(() => import("./pages/people/PeoplePage"));
const PersonPage = lazy(() => import("./pages/people/PersonPage"));
const ChangePasswordPage = lazy(() => import("./pages/profile/ChangePasswordPage"));
const EditProfilePage = lazy(() => import("./pages/profile/EditProfilePage"));
const ProfilePage = lazy(() => import("./pages/profile/ProfilePage"));
const ListingFormPage = lazy(() => import("./pages/seller/ListingFormPage"));
const SellerDashboardPage = lazy(() => import("./pages/seller/SellerDashboardPage"));
const ShopFormPage = lazy(() => import("./pages/seller/ShopFormPage"));
const UnauthorizedPage = lazy(() => import("./pages/UnauthorizedPage"));

function MainLayout({ children }) {
  return (
    <>
      <Header />
      <Suspense fallback={<main className="min-h-[75vh] bg-loco-ice py-10"><Spinner /></main>}>{children}</Suspense>
      <Footer />
    </>
  );
}

const page = (element) => <MainLayout>{element}</MainLayout>;

export default function App() {
  return (
    <Routes>
      {/* Public marketplace, people and jobs */}
      <Route path="/" element={page(<HomePage />)} />
      <Route path="/search" element={page(<SearchPage />)} />
      <Route path="/shop" element={page(<ListingsPage mode="shop" />)} />
      <Route path="/second-hand" element={page(<ListingsPage mode="second-hand" />)} />
      <Route path="/services" element={page(<ListingsPage mode="services" />)} />
      <Route path="/listings/:slug" element={page(<ListingDetailPage />)} />
      <Route path="/shops" element={page(<ShopsPage />)} />
      <Route path="/shops/:slug" element={page(<ShopPage />)} />
      <Route path="/people" element={page(<PeoplePage />)} />
      <Route path="/people/:id" element={page(<PersonPage />)} />
      <Route path="/jobs" element={page(<JobsPage />)} />
      <Route path="/jobs/:slug" element={page(<JobDetailPage />)} />
      <Route path="/unauthorized" element={page(<UnauthorizedPage />)} />

      {/* Authentication */}
      <Route element={<PublicOnlyRoute />}>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Route>
      </Route>

      {/* Any logged-in user */}
      <Route element={<ProtectedRoute />}>
        <Route path="/jobs/new" element={page(<JobFormPage />)} />
        <Route path="/jobs/:id/edit" element={page(<JobFormPage />)} />
        <Route path="/hiring" element={page(<HiringPage />)} />
        <Route path="/hiring/:id" element={page(<HiringPage />)} />
        <Route path="/applications" element={page(<ApplicationsPage />)} />
        <Route path="/connections" element={page(<ConnectionsPage />)} />
        <Route path="/profile" element={page(<ProfilePage />)} />
        <Route path="/profile/edit" element={page(<EditProfilePage />)} />
        <Route path="/profile/change-password" element={page(<ChangePasswordPage />)} />
      </Route>

      {/* Sellers */}
      <Route element={<RoleRoute allowedRoles={["SELLER", "ADMIN"]} />}>
        <Route path="/seller" element={page(<SellerDashboardPage />)} />
        <Route path="/seller/shop" element={page(<ShopFormPage />)} />
        <Route path="/seller/listings/new" element={page(<ListingFormPage />)} />
        <Route path="/seller/listings/:id/edit" element={page(<ListingFormPage />)} />
      </Route>

      {/* Administrators */}
      <Route element={<RoleRoute allowedRoles={["ADMIN"]} />}>
        <Route path="/admin" element={page(<AdminDashboardPage />)} />
        <Route path="/admin/shops/new" element={page(<ShopFormPage admin />)} />
        <Route path="/admin/shops/:id" element={page(<AdminShopPage />)} />
        <Route path="/admin/shops/:id/edit" element={page(<ShopFormPage admin />)} />
        <Route path="/admin/shops/:shopId/listings/new" element={page(<ListingFormPage admin />)} />
        <Route path="/admin/shops/:shopId/listings/:id/edit" element={page(<ListingFormPage admin />)} />
      </Route>

      <Route path="*" element={page(<NotFoundPage />)} />
    </Routes>
  );
}
