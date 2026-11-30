import { Link, useLocation, useNavigate } from 'react-router';
import { ArrowRight, LogOut, PackageSearch, ShoppingBag, UserRound } from 'lucide-react';
import { useAuth } from '@/app/auth-provider';
import { BRAND } from '@/lib/brand';
import { buildAuthLink } from '@/lib/redirect';
import { useCart } from '@/app/cart-provider';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Sheet } from '@/components/ui/sheet';

const categories = ['Tops', 'Bottoms', 'Outerwear', 'Dresses'];

export function MobileNav({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { user, logout } = useAuth();
  const { openCart } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const close = () => onOpenChange(false);

  const signOut = async () => {
    await logout();
    close();
    navigate('/');
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange} side="left" widthClassName="max-w-75">
      <div className="flex h-full flex-col">
        <div className="border-b border-zinc-200 px-5 py-5">
          <p className="text-sm font-semibold tracking-[0.24em] text-zinc-900">{BRAND.wordmark}</p>
          <p className="mt-1 text-[9px] font-medium uppercase tracking-[0.3em] text-zinc-500">{BRAND.subtitle}</p>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Mobile">
          <Link
            to="/"
            onClick={close}
            className="flex items-center justify-between rounded-md px-3 py-3 text-sm font-medium text-zinc-900 hover:bg-zinc-100"
          >
            New arrivals
            <ArrowRight className="h-4 w-4 text-zinc-400" />
          </Link>
          {categories.map((category) => (
            <Link
              key={category}
              to={`/?category=${encodeURIComponent(category)}`}
              onClick={close}
              className="flex items-center justify-between rounded-md px-3 py-3 text-sm text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
            >
              {category}
              <ArrowRight className="h-4 w-4 text-zinc-300" />
            </Link>
          ))}
          <Separator className="my-3" />
          <Link to="/credits" onClick={close} className="flex items-center gap-3 rounded-md px-3 py-3 text-sm text-zinc-600 hover:bg-zinc-100">
            <ShoppingBag className="h-4 w-4" />
            Try-on credits
          </Link>
          <Link to="/track" onClick={close} className="flex items-center gap-3 rounded-md px-3 py-3 text-sm text-zinc-600 hover:bg-zinc-100">
            <PackageSearch className="h-4 w-4" />
            Track an order
          </Link>
          <button
            type="button"
            onClick={() => {
              close();
              openCart();
            }}
            className="flex w-full items-center gap-3 rounded-md px-3 py-3 text-sm text-zinc-600 hover:bg-zinc-100"
          >
            <ShoppingBag className="h-4 w-4" />
            Shopping bag
          </button>
          <Separator className="my-3" />
          {user ? (
            <>
              <Link to="/account" onClick={close} className="flex items-center gap-3 rounded-md px-3 py-3 text-sm text-zinc-600 hover:bg-zinc-100">
                <UserRound className="h-4 w-4" />
                My account
              </Link>
              <button
                type="button"
                onClick={signOut}
                className="flex w-full items-center gap-3 rounded-md px-3 py-3 text-sm text-zinc-600 hover:bg-zinc-100"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </>
          ) : (
            <div className="px-3 pt-2">
              <Button
                className="w-full"
                onClick={() => {
                  close();
                  navigate(buildAuthLink('/login', location));
                }}
              >
                Sign in
              </Button>
              <Button
                variant="outline"
                className="mt-2 w-full"
                onClick={() => {
                  close();
                  navigate(buildAuthLink('/register', location));
                }}
              >
                Create account
              </Button>
            </div>
          )}
        </nav>
        <div className="border-t border-zinc-200 px-5 py-4 text-[11px] leading-5 text-zinc-500">
          Support hours {BRAND.supportHours} daily
          <br />
          {BRAND.contactEmail}
        </div>
      </div>
    </Sheet>
  );
}
