import { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { Menu, PanelLeftClose, PanelLeftOpen, Store } from 'lucide-react';
import { useAuth } from '@/app/auth-provider';
import { AdminSidebar } from '@/components/layout/admin-sidebar';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

const titles: { path: string; label: string }[] = [
  { path: '/admin/orders', label: 'Orders' },
  { path: '/admin/products', label: 'Products' },
  { path: '/admin/inventory', label: 'Inventory' },
  { path: '/admin/returns', label: 'Returns' },
  { path: '/admin/approvals', label: 'Approvals' },
  { path: '/admin/promotions', label: 'Promotions' },
  { path: '/admin/users', label: 'Users and roles' },
  { path: '/admin/configs', label: 'System settings' },
  { path: '/admin', label: 'Business overview' },
];

export function AdminLayout() {
  const { user } = useAuth();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const active = titles.find((entry) => location.pathname === entry.path || (entry.path !== '/admin' && location.pathname.startsWith(entry.path)));

  if (!user) return null;

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-30 hidden border-r border-zinc-200 bg-white transition-[width] duration-200 lg:block',
          collapsed ? 'w-17' : 'w-64',
        )}
      >
        <AdminSidebar collapsed={collapsed} />
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen} side="left" widthClassName="max-w-70">
        <AdminSidebar onNavigate={() => setMobileOpen(false)} />
      </Sheet>

      <div className={cn('transition-[padding] duration-200', collapsed ? 'lg:pl-17' : 'lg:pl-64')}>
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-zinc-200 bg-white/95 px-4 backdrop-blur-sm lg:px-6">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
              <Menu className="h-5 w-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="hidden lg:inline-flex"
              onClick={() => setCollapsed((value) => !value)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
            </Button>
            <div className="ml-1 hidden h-5 w-px bg-zinc-200 lg:block" />
            <p className="ml-1 text-sm font-medium text-zinc-900">{active?.label ?? 'Back office'}</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-400 sm:inline">
              {user.role}
            </span>
            <span className="hidden h-4 w-px bg-zinc-200 sm:block" />
            <Link
              to="/"
              className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-xs text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
            >
              <Store className="h-4 w-4" />
              <span className="hidden sm:inline">Storefront</span>
            </Link>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-900 text-[10px] font-semibold text-white">
              {user.fullName
                .split(' ')
                .slice(0, 2)
                .map((part) => part[0])
                .join('')}
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-355 p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
