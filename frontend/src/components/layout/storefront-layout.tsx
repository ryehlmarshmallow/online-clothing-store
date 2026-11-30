import { Outlet } from 'react-router';
import { CartDrawer } from '@/components/layout/cart-drawer';
import { StorefrontFooter } from '@/components/layout/storefront-footer';
import { StorefrontHeader } from '@/components/layout/storefront-header';

export function StorefrontLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <StorefrontHeader />
      <main className="flex-1">
        <Outlet />
      </main>
      <StorefrontFooter />
      <CartDrawer />
    </div>
  );
}
