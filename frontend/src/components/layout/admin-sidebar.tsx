import { NavLink, useNavigate } from 'react-router';
import {
  BadgePercent,
  Boxes,
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  RotateCcw,
  Settings,
  Shirt,
  ShoppingCart,
  Store,
  Users,
} from 'lucide-react';
import { useAuth } from '@/app/auth-provider';
import { BRAND } from '@/lib/brand';
import { cn } from '@/lib/utils';
import type { Role } from '@/types';

type NavItem = {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles: Role[];
  end?: boolean;
};

const groups: { label: string; items: NavItem[] }[] = [
  {
    label: 'Overview',
    items: [
      { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, roles: ['MANAGER', 'ADMIN'], end: true },
    ],
  },
  {
    label: 'Store operations',
    items: [
      { to: '/admin/orders', label: 'Orders', icon: ShoppingCart, roles: ['STAFF', 'MANAGER', 'ADMIN'] },
      { to: '/admin/products', label: 'Products', icon: Shirt, roles: ['STAFF', 'MANAGER', 'ADMIN'] },
      { to: '/admin/inventory', label: 'Inventory', icon: Boxes, roles: ['STAFF', 'MANAGER', 'ADMIN'] },
      { to: '/admin/returns', label: 'Returns', icon: RotateCcw, roles: ['STAFF', 'MANAGER', 'ADMIN'] },
      { to: '/admin/promotions', label: 'Promotions', icon: BadgePercent, roles: ['STAFF', 'MANAGER', 'ADMIN'] },
    ],
  },
  {
    label: 'Governance',
    items: [
      { to: '/admin/approvals', label: 'Approvals', icon: ClipboardCheck, roles: ['MANAGER', 'ADMIN'] },
      { to: '/admin/users', label: 'Users and roles', icon: Users, roles: ['ADMIN'] },
      { to: '/admin/configs', label: 'System settings', icon: Settings, roles: ['ADMIN'] },
    ],
  },
];

export function AdminSidebar({
  collapsed = false,
  onNavigate,
}: {
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  const signOut = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="flex h-full flex-col bg-white">
      <div className={cn('flex h-14 items-center border-b border-zinc-200', collapsed ? 'justify-center px-2' : 'px-5')}>
        <NavLink to="/admin" onClick={onNavigate} className="flex flex-col leading-none">
          {collapsed ? (
            <span className="text-sm font-semibold tracking-[0.2em] text-zinc-900">{BRAND.shortMark}</span>
          ) : (
            <>
              <span className="text-sm font-semibold tracking-[0.22em] text-zinc-900">{BRAND.wordmark}</span>
              <span className="mt-1 text-[8px] font-medium uppercase tracking-[0.28em] text-zinc-500">{BRAND.opsSubtitle}</span>
            </>
          )}
        </NavLink>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-4" aria-label="Back office">
        {groups.map((group) => {
          const visible = group.items.filter((item) => item.roles.includes(user.role));
          if (visible.length === 0) return null;
          return (
            <div key={group.label} className="mb-5">
              {!collapsed ? (
                <p className="px-3 pb-2 text-[9px] font-semibold uppercase tracking-[0.18em] text-zinc-400">
                  {group.label}
                </p>
              ) : null}
              <ul className="space-y-0.5">
                {visible.map((item) => (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      onClick={onNavigate}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'group flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors',
                          collapsed && 'justify-center px-0',
                          isActive
                            ? 'bg-zinc-900 text-white'
                            : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900',
                        )
                      }
                    >
                      <item.icon className="h-4 w-4 shrink-0" strokeWidth={1.8} />
                      {!collapsed ? <span className="truncate">{item.label}</span> : null}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-zinc-200 p-2">
        <NavLink
          to="/"
          onClick={onNavigate}
          className={cn(
            'flex items-center gap-3 rounded-md px-3 py-2 text-xs text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900',
            collapsed && 'justify-center px-0',
          )}
          title="View storefront"
        >
          <Store className="h-4 w-4" strokeWidth={1.8} />
          {!collapsed ? 'View storefront' : null}
        </NavLink>
        <div className={cn('mt-1 flex items-center gap-2 rounded-md px-2 py-2', collapsed && 'justify-center')}>
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-[11px] font-semibold text-zinc-600">
            {user.fullName
              .split(' ')
              .slice(0, 2)
              .map((part) => part[0])
              .join('')}
          </div>
          {!collapsed ? (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-zinc-900">{user.fullName}</p>
              <p className="truncate text-[10px] uppercase tracking-widest text-zinc-500">{user.role}</p>
            </div>
          ) : null}
          {!collapsed ? (
            <button
              type="button"
              onClick={signOut}
              aria-label="Sign out"
              className="text-zinc-400 hover:text-zinc-900"
            >
              <LogOut className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
