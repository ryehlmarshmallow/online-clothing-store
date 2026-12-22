import { useState, type FormEvent } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { Menu, Search, ShoppingBag, UserRound } from 'lucide-react';
import { useAuth } from '@/app/auth-provider';
import { useCart } from '@/app/cart-provider';
import { Button } from '@/components/ui/button';
import { MobileNav } from '@/components/layout/mobile-nav';
import { BRAND } from '@/lib/brand';
import { buildAuthLink } from '@/lib/redirect';
import { cn } from '@/lib/utils';

const categories = [
  { label: 'Tops', value: 'Tops' },
  { label: 'Bottoms', value: 'Bottoms' },
  { label: 'Outerwear', value: 'Outerwear' },
  { label: 'Dresses', value: 'Dresses' },
];

export function StorefrontHeader() {
  const { user } = useAuth();
  const { count, openCart } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    navigate(search.trim() ? `/?q=${encodeURIComponent(search.trim())}` : '/');
    setSearchOpen(false);
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-zinc-200 bg-white">
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-2 lg:hidden">
            <Button variant="ghost" size="icon" aria-label="Open menu" onClick={() => setMobileOpen(true)}>
              <Menu className="h-5 w-5" />
            </Button>
          </div>

          <Link to="/" className="flex shrink-0 flex-col leading-none" aria-label={`${BRAND.name} home`}>
            <span className="text-base font-semibold tracking-[0.26em] text-zinc-900">{BRAND.wordmark}</span>
            <span className="mt-1 text-[9px] font-medium uppercase tracking-[0.32em] text-zinc-500">{BRAND.subtitle}</span>
          </Link>

          <nav className="hidden items-center gap-7 lg:flex" aria-label="Primary">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                cn('text-xs font-medium uppercase tracking-widest transition-colors', isActive ? 'text-zinc-900' : 'text-zinc-500 hover:text-zinc-900')
              }
            >
              New arrivals
            </NavLink>
            {categories.map((category) => (
              <Link
                key={category.value}
                to={`/?category=${encodeURIComponent(category.value)}`}
                className="text-xs font-medium uppercase tracking-widest text-zinc-500 transition-colors hover:text-zinc-900"
              >
                {category.label}
              </Link>
            ))}
            <Link to="/credits" className="text-xs font-medium uppercase tracking-widest text-zinc-500 hover:text-zinc-900">
              Try-on credits
            </Link>
          </nav>

          <div className="flex items-center gap-0.5">
            <Button variant="ghost" size="icon" aria-label="Search" onClick={() => setSearchOpen((open) => !open)}>
              <Search className="h-4.5 w-4.5" />
            </Button>
            <Link
              to={user ? '/account' : buildAuthLink('/login', location)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900"
              aria-label={user ? 'Account' : 'Sign in'}
            >
              <UserRound className="h-4.5 w-4.5" />
            </Link>
            <button
              type="button"
              onClick={openCart}
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-md text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900"
              aria-label={`Shopping bag with ${count} items`}
            >
              <ShoppingBag className="h-4.5 w-4.5" />
              {count > 0 ? (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-zinc-900 px-1 text-[9px] font-semibold leading-none text-white tabular-nums">
                  {count}
                </span>
              ) : null}
            </button>
          </div>
        </div>
        {searchOpen ? (
          <div className="border-t border-zinc-100 bg-white">
            <form onSubmit={submitSearch} className="container-page flex items-center gap-2 py-3">
              <Search className="h-4 w-4 text-zinc-400" />
              <input
                autoFocus
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search products, categories, or fabric"
                className="h-8 flex-1 border-0 bg-transparent text-sm text-zinc-900 outline-none placeholder:text-zinc-400"
              />
              <Button type="submit" size="sm">
                Search
              </Button>
            </form>
          </div>
        ) : null}
      </header>
      <MobileNav open={mobileOpen} onOpenChange={setMobileOpen} />
    </>
  );
}
