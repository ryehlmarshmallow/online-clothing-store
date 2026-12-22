import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { BadgeCheck, Coins, LogOut, Mail, Phone, ShieldCheck, Smartphone, Sparkles } from 'lucide-react';
import { useAuth } from '@/app/auth-provider';
import { api } from '@/lib/api';
import { formatNumber, formatVnd } from '@/lib/format';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { PhoneOtpModal } from '@/features/auth/phone-otp-modal';

const vipCopy: Record<string, string> = {
  STANDARD: 'Entry tier · 0% member discount',
  SILVER: 'Silver · 3% member discount from 2.000.000 đ lifetime spend',
  GOLD: 'Gold · 5% member discount from 5.000.000 đ lifetime spend',
  DIAMOND: 'Diamond · 8% member discount from 10.000.000 đ lifetime spend',
};

export function ProfileTab() {
  const { user, logout } = useAuth();
  const [otpOpen, setOtpOpen] = useState(false);
  const balanceQuery = useQuery({ queryKey: ['credits', 'balance'], queryFn: api.credits.balance, enabled: Boolean(user) });

  if (!user) return null;

  return (
    <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
      <div className="space-y-5">
        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-zinc-900 text-sm font-semibold text-white">
                {user.fullName.split(' ').slice(0, 2).map((part) => part[0]).join('')}
              </div>
              <div>
                <h3 className="text-base font-semibold text-zinc-900">{user.fullName}</h3>
                <p className="text-xs text-zinc-500">{user.role === 'CUSTOMER' ? 'Member' : user.role} account</p>
              </div>
            </div>
            <Badge variant={user.phoneVerified ? 'success' : 'warning'} className="gap-1">
              {user.phoneVerified ? <BadgeCheck className="h-3 w-3" /> : <Smartphone className="h-3 w-3" />}
              {user.phoneVerified ? 'Phone verified' : 'Phone not verified'}
            </Badge>
          </div>
          <div className="mt-5 space-y-3 text-sm">
            <div className="flex items-center gap-3 text-zinc-600"><Mail className="h-4 w-4 text-zinc-400" />{user.email}</div>
            <div className="flex items-center gap-3 text-zinc-600"><Phone className="h-4 w-4 text-zinc-400" />{user.phone}</div>
          </div>
          {!user.phoneVerified ? (
            <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3">
              <p className="text-xs font-medium text-amber-900">Verify your phone to unlock try-on</p>
              <p className="mt-1 text-[11px] leading-5 text-amber-800">Verified phone numbers receive three free credits exactly once.</p>
              <Button size="sm" className="mt-3" onClick={() => setOtpOpen(true)}>
                <Smartphone className="h-3.5 w-3.5" />
                Verify phone
              </Button>
            </div>
          ) : null}
          <Separator className="my-5" />
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/credits" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
              <Coins className="h-3.5 w-3.5" />
              Buy credits
            </Link>
            <Button variant="ghost" size="sm" className="text-zinc-500" onClick={() => logout()}>
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </Button>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-zinc-900">Membership</h3>
            <Badge variant="dark">{user.vipTier}</Badge>
          </div>
          <p className="mt-2 text-xs leading-5 text-zinc-500">{vipCopy[user.vipTier]}</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-md border border-zinc-100 bg-zinc-50 p-3">
              <p className="text-[10px] uppercase tracking-widest text-zinc-400">Lifetime spend</p>
              <p className="mt-1 text-sm font-semibold text-zinc-900 tabular-nums">{formatVnd(user.cumulativeSpendVnd)}</p>
            </div>
            <div className="rounded-md border border-zinc-100 bg-zinc-50 p-3">
              <p className="text-[10px] uppercase tracking-widest text-zinc-400">Free grant used</p>
              <p className="mt-1 text-sm font-semibold text-zinc-900">{user.freeTryOnGranted ? 'Yes' : 'Available'}</p>
            </div>
          </div>
          <div className="mt-4">
            <div className="flex justify-between text-[10px] text-zinc-400">
              <span>STANDARD</span><span>SILVER</span><span>GOLD</span><span>DIAMOND</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-100">
              <div
                className="h-full rounded-full bg-zinc-900"
                style={{ width: `${Math.min(100, Math.max(4, user.cumulativeSpendVnd / 100000))}%` }}
              />
            </div>
          </div>
        </Card>
      </div>

      <div className="space-y-5">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-zinc-900">Try-on credits</h3>
            <Sparkles className="h-4 w-4 text-zinc-400" />
          </div>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-zinc-900 tabular-nums">
            {formatNumber(balanceQuery.data?.balance ?? 0)}
          </p>
          <p className="mt-1 text-xs text-zinc-500">credits available</p>
          <dl className="mt-4 space-y-2 text-xs">
            <div className="flex justify-between"><dt className="text-zinc-500">Free granted</dt><dd className="text-zinc-800 tabular-nums">{formatNumber(balanceQuery.data?.freeGranted ?? 0)}</dd></div>
            <div className="flex justify-between"><dt className="text-zinc-500">Used this month</dt><dd className="text-zinc-800 tabular-nums">{formatNumber(balanceQuery.data?.consumedThisMonth ?? 0)}</dd></div>
          </dl>
          <Link to="/credits" className={buttonVariants({ variant: 'outline', className: 'mt-4 w-full' })}>
            Manage credits
          </Link>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-zinc-500" />
            <h3 className="text-sm font-semibold text-zinc-900">Account security</h3>
          </div>
          <ul className="mt-3 space-y-2 text-[11px] leading-5 text-zinc-500">
            <li>Session JWT stored in an HttpOnly, SameSite=Lax cookie.</li>
            <li>Try-on images are only served through an authenticated proxy.</li>
            <li>Consent can be withdrawn from the Privacy tab at any time.</li>
          </ul>
        </Card>
      </div>

      <PhoneOtpModal
        open={otpOpen}
        onOpenChange={setOtpOpen}
        phone={user.phone}
        onVerified={() => balanceQuery.refetch()}
      />
    </div>
  );
}
