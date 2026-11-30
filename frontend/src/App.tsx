import { Suspense, lazy } from 'react';
import { Link, Route, Routes } from 'react-router';
import { ArrowUpRight, Compass } from 'lucide-react';
import { ProtectedRoute } from '@/app/protected-route';
import { ScrollToTop } from '@/app/scroll-to-top';
import { AdminLayout } from '@/components/layout/admin-layout';
import { StorefrontLayout } from '@/components/layout/storefront-layout';
import { LoadingState } from '@/components/shared/loading-state';
import { buttonVariants } from '@/components/ui/button';

const LoginPage = lazy(() => import('@/features/auth/login-page').then((module) => ({ default: module.LoginPage })));
const RegisterPage = lazy(() => import('@/features/auth/register-page').then((module) => ({ default: module.RegisterPage })));
const CatalogPage = lazy(() => import('@/features/catalog/catalog-page').then((module) => ({ default: module.CatalogPage })));
const ProductDetailPage = lazy(() => import('@/features/catalog/product-detail-page').then((module) => ({ default: module.ProductDetailPage })));
const CartPage = lazy(() => import('@/features/cart/cart-page').then((module) => ({ default: module.CartPage })));
const CheckoutPage = lazy(() => import('@/features/checkout/checkout-page').then((module) => ({ default: module.CheckoutPage })));
const MockPaymentPage = lazy(() => import('@/features/checkout/mock-payment-page').then((module) => ({ default: module.MockPaymentPage })));
const OrderConfirmationPage = lazy(() => import('@/features/checkout/order-confirmation-page').then((module) => ({ default: module.OrderConfirmationPage })));
const OrderTrackingPage = lazy(() => import('@/features/checkout/order-tracking-page').then((module) => ({ default: module.OrderTrackingPage })));
const PaymentResultPage = lazy(() => import('@/features/checkout/payment-result-page').then((module) => ({ default: module.PaymentResultPage })));
const CreditShopPage = lazy(() => import('@/features/credits/credit-shop-page').then((module) => ({ default: module.CreditShopPage })));
const AccountPage = lazy(() => import('@/features/account/account-page').then((module) => ({ default: module.AccountPage })));
const AnalyticsReportPage = lazy(() => import('@/features/admin/dashboard/AnalyticsReportPage').then((module) => ({ default: module.AnalyticsReportPage })));
const AdminProductListPage = lazy(() => import('@/features/admin/products/AdminProductListPage').then((module) => ({ default: module.AdminProductListPage })));
const StockIntakePage = lazy(() => import('@/features/admin/inventory/StockIntakePage').then((module) => ({ default: module.StockIntakePage })));
const FulfillmentQueuePage = lazy(() => import('@/features/admin/orders/FulfillmentQueuePage').then((module) => ({ default: module.FulfillmentQueuePage })));
const ReturnInspectionPage = lazy(() => import('@/features/admin/returns/ReturnInspectionPage').then((module) => ({ default: module.ReturnInspectionPage })));
const ManagerApprovalQueuePage = lazy(() => import('@/features/admin/approvals/ManagerApprovalQueuePage').then((module) => ({ default: module.ManagerApprovalQueuePage })));
const VipAndPromotionsPage = lazy(() => import('@/features/admin/promotions/VipAndPromotionsPage').then((module) => ({ default: module.VipAndPromotionsPage })));
const UsersAndRolesPage = lazy(() => import('@/features/admin/system/UsersAndRolesPage').then((module) => ({ default: module.UsersAndRolesPage })));
const SystemConfigPage = lazy(() => import('@/features/admin/system/SystemConfigPage').then((module) => ({ default: module.SystemConfigPage })));

function NotFoundPage() {
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-500">
        <Compass className="h-5 w-5" />
      </div>
      <p className="mt-5 text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-500">404</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900">This page is not in the collection</h1>
      <p className="mt-2 max-w-sm text-sm leading-6 text-zinc-500">
        The link may be outdated, or the piece has been moved to the archive.
      </p>
      <Link to="/" className={buttonVariants({ className: 'mt-6' })}>
        Back to the storefront
        <ArrowUpRight className="h-4 w-4" />
      </Link>
    </div>
  );
}

export function App() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<LoadingState label="Loading" className="py-32" />}>
        <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/payment/mock/:txnId" element={<MockPaymentPage />} />

        <Route element={<StorefrontLayout />}>
          <Route index element={<CatalogPage />} />
          <Route path="products/:slug" element={<ProductDetailPage />} />
          <Route path="cart" element={<CartPage />} />
          <Route path="checkout" element={<CheckoutPage />} />
          <Route path="credits" element={<CreditShopPage />} />
          <Route path="track" element={<OrderTrackingPage />} />
          <Route path="payment/result" element={<PaymentResultPage />} />
          <Route path="orders/confirmation/:orderCode" element={<OrderConfirmationPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="account" element={<AccountPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        <Route path="/admin" element={<ProtectedRoute roles={['STAFF', 'MANAGER', 'ADMIN']} />}>
          <Route element={<AdminLayout />}>
            <Route element={<ProtectedRoute roles={['MANAGER', 'ADMIN']} />}>
              <Route index element={<AnalyticsReportPage />} />
            </Route>
            <Route path="orders" element={<FulfillmentQueuePage />} />
            <Route path="products" element={<AdminProductListPage />} />
            <Route path="inventory" element={<StockIntakePage />} />
            <Route path="returns" element={<ReturnInspectionPage />} />
            <Route path="promotions" element={<VipAndPromotionsPage />} />
            <Route element={<ProtectedRoute roles={['MANAGER', 'ADMIN']} />}>
              <Route path="approvals" element={<ManagerApprovalQueuePage />} />
            </Route>
            <Route element={<ProtectedRoute roles={['ADMIN']} />}>
              <Route path="users" element={<UsersAndRolesPage />} />
              <Route path="configs" element={<SystemConfigPage />} />
            </Route>
          </Route>
        </Route>
        </Routes>
      </Suspense>
    </>
  );
}
