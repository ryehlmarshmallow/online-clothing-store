import { Link, useLocation } from 'react-router';
import { ArrowRight, AtSign, Mail, MapPin, Phone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BRAND } from '@/lib/brand';
import { buildAuthLink } from '@/lib/redirect';

export function StorefrontFooter() {
  const location = useLocation();
  return (
    <footer className="mt-20 border-t border-zinc-200 bg-white">
      <div className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-sm font-semibold tracking-[0.24em] text-zinc-900">{BRAND.wordmark}</p>
          <p className="mt-1 text-[9px] font-medium uppercase tracking-[0.3em] text-zinc-500">{BRAND.subtitle}</p>
          <p className="mt-4 max-w-xs text-sm leading-6 text-zinc-500">{BRAND.tagline}</p>
        </div>
        <div>
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-900">Shop</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-zinc-500">
            <li><Link to="/" className="hover:text-zinc-900">New arrivals</Link></li>
            <li><Link to="/?category=Tops" className="hover:text-zinc-900">Tops</Link></li>
            <li><Link to="/?category=Bottoms" className="hover:text-zinc-900">Bottoms</Link></li>
            <li><Link to="/?category=Outerwear" className="hover:text-zinc-900">Outerwear</Link></li>
            <li><Link to="/?category=Dresses" className="hover:text-zinc-900">Dresses</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-900">Support</h3>
          <ul className="mt-4 space-y-2.5 text-sm text-zinc-500">
            <li><Link to="/track" className="hover:text-zinc-900">Track an order</Link></li>
            <li><Link to="/credits" className="hover:text-zinc-900">Try-on credits</Link></li>
            <li><Link to="/account" className="hover:text-zinc-900">Returns and exchanges</Link></li>
            <li><Link to={buildAuthLink('/login', location)} className="hover:text-zinc-900">Sign in</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-900">Newsletter</h3>
          <p className="mt-4 text-sm leading-6 text-zinc-500">
            New pieces, fabric stories, and private try-on sessions.
          </p>
          <form className="mt-4 flex gap-2" onSubmit={(event) => event.preventDefault()}>
            <div className="relative flex-1">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="email"
                required
                placeholder="Email address"
                className="h-10 w-full rounded-md border border-zinc-200 bg-white pl-9 pr-3 text-sm outline-none placeholder:text-zinc-400 focus:border-zinc-400"
              />
            </div>
            <Button type="submit" size="icon" aria-label="Join the newsletter">
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>
          <div className="mt-5 space-y-2 text-xs text-zinc-500">
            <p className="flex items-center gap-2"><Phone className="h-3.5 w-3.5" /> {BRAND.contactPhone}</p>
            <p className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5" /> {BRAND.contactAddress}</p>
            <p className="flex items-center gap-2"><AtSign className="h-3.5 w-3.5" /> {BRAND.socialHandle}</p>
          </div>
        </div>
      </div>
      <div className="border-t border-zinc-100">
        <div className="container-page flex flex-col gap-2 py-5 text-[11px] text-zinc-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 {BRAND.name}. All rights reserved.</p>
          <p className="flex items-center gap-3">
            <span>Privacy</span>
            <span className="h-3 w-px bg-zinc-200" />
            <span>Terms</span>
            <span className="h-3 w-px bg-zinc-200" />
            <span>Shipping</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
