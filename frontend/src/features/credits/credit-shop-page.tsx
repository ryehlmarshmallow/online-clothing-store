import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Check, Coins, CreditCard, QrCode, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '@/app/auth-provider';
import { api, ApiError } from '@/lib/api';
import { formatDate, formatNumber, formatVnd, humanize } from '@/lib/format';
import { buildAuthLink } from '@/lib/redirect';
import { cn } from '@/lib/utils';
import { useToast } from '@/components/ui/toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingState } from '@/components/shared/loading-state';
import type { CreditOffer, PaymentMethod } from '@/types';

export function CreditShopPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [selectedOffer, setSelectedOffer] = useState<CreditOffer | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('VNPAY');

  const offersQuery = useQuery({ queryKey: ['credits', 'offers'], queryFn: api.credits.offers });
  const balanceQuery = useQuery({
    queryKey: ['credits', 'balance'],
    queryFn: api.credits.balance,
    enabled: Boolean(user),
  });

  const purchaseMutation = useMutation({
    mutationFn: () => {
      if (!selectedOffer) throw new Error('No offer selected');
      return api.credits.purchase(selectedOffer.code, paymentMethod);
    },
    onSuccess: (result) => {
      setSelectedOffer(null);
      void queryClient.invalidateQueries({ queryKey: ['credits'] });
      toast({
        title: 'Payment session created',
        description: 'Complete the sandbox payment to receive your credits.',
        variant: 'info',
      });
      const url = result.payment.paymentUrl;
      if (url) {
        if (url.startsWith('http')) window.location.assign(url);
        else navigate(url);
      }
    },
    onError: (error: unknown) => {
      toast({
        title: 'Could not start the purchase',
        description: error instanceof ApiError ? error.message : 'Please try again.',
        variant: 'error',
      });
    },
  });

  const balance = balanceQuery.data;

  return (
    <div className="container-page py-10 lg:py-14">
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div>
          <Badge variant="neutral" className="gap-1"><Sparkles className="h-3 w-3" />Virtual try-on credits</Badge>
          <h1 className="mt-4 max-w-xl text-3xl font-semibold leading-tight tracking-[-0.03em] text-zinc-900 sm:text-4xl">
            Try before you commit, without wasting credits.
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-zinc-500">
            One credit generates one private try-on preview. Credits are deducted only after a successful inference;
            failures and timeouts are always free. Packs stay valid for 180 days, monthly credits for 30 days.
          </p>
          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-xs text-zinc-500">
            <span className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-600" />Zero-charge failures</span>
            <span className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-600" />Images private by default</span>
            <span className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-600" />No auto-renewal</span>
          </div>
        </div>
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-[0.12em] text-zinc-500">Your balance</p>
            <Coins className="h-4 w-4 text-zinc-400" />
          </div>
          {user ? (
            balanceQuery.isLoading ? (
              <p className="mt-3 text-sm text-zinc-400">Loading balance</p>
            ) : (
              <>
                <p className="mt-2 text-4xl font-semibold tracking-tight text-zinc-900 tabular-nums">{formatNumber(balance?.balance ?? 0)}</p>
                <p className="mt-1 text-xs text-zinc-500">credits available</p>
                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-zinc-100 pt-3 text-xs">
                  <div><p className="text-zinc-400">Free granted</p><p className="mt-1 font-medium text-zinc-900 tabular-nums">{formatNumber(balance?.freeGranted ?? 0)}</p></div>
                  <div><p className="text-zinc-400">Used this month</p><p className="mt-1 font-medium text-zinc-900 tabular-nums">{formatNumber(balance?.consumedThisMonth ?? 0)}</p></div>
                </div>
                <Link to="/account" className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-zinc-900 underline underline-offset-4">
                  View credit ledger
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            )
          ) : (
            <>
              <p className="mt-2 text-sm leading-6 text-zinc-500">Sign in to see your balance and purchase credits. New verified accounts receive three free previews.</p>
              <Link to={buildAuthLink('/login', '/credits')} className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-md bg-zinc-900 px-4 text-sm font-medium text-white">
                Sign in
              </Link>
            </>
          )}
        </Card>
      </div>

      <section className="mt-12">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-500">Top up</p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight text-zinc-900">Credit packs</h2>
          </div>
          <p className="hidden text-xs text-zinc-500 sm:block">Prices in VND · VAT included</p>
        </div>

        {offersQuery.isLoading ? (
          <LoadingState label="Loading offers" />
        ) : offersQuery.isError ? (
          <ErrorState title="Offers could not load" onRetry={() => offersQuery.refetch()} />
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {offersQuery.data?.map((offer) => (
              <Card key={offer.id} className={cn('relative flex flex-col p-5', offer.code === 'PACK_60' && 'border-zinc-900')}>
                {offer.code === 'PACK_60' ? (
                  <Badge variant="dark" className="absolute right-4 top-4">Best value</Badge>
                ) : offer.offerType === 'SUBSCRIPTION' ? (
                  <Badge variant="info" className="absolute right-4 top-4">Monthly</Badge>
                ) : null}
                <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-zinc-400">{offer.offerType === 'SUBSCRIPTION' ? 'Monthly pack' : 'One-time pack'}</p>
                <h3 className="mt-2 text-lg font-semibold text-zinc-900">{offer.name}</h3>
                <p className="mt-3 text-3xl font-semibold tracking-tight text-zinc-900 tabular-nums">{formatNumber(offer.credits)}</p>
                <p className="text-xs text-zinc-500">try-on credits</p>
                <div className="mt-4 flex items-baseline justify-between border-t border-zinc-100 pt-4">
                  <span className="text-sm font-semibold text-zinc-900 tabular-nums">{formatVnd(offer.priceVnd)}</span>
                  <span className="text-[11px] text-zinc-500 tabular-nums">{formatVnd(offer.pricePerCreditVnd)} / credit</span>
                </div>
                <p className="mt-2 text-[11px] text-zinc-500">Valid for {offer.validityDays} days · no auto-renewal</p>
                <Button
                  className="mt-5 w-full"
                  variant={offer.code === 'PACK_60' ? 'default' : 'outline'}
                  onClick={() => {
                    if (!user) {
                      navigate(buildAuthLink('/login', '/credits'));
                      return;
                    }
                    setSelectedOffer(offer);
                  }}
                >
                  {user ? 'Purchase pack' : 'Sign in to buy'}
                </Button>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section className="mt-12">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-900">How credits work</h2>
          <Link to="/account" className="text-xs text-zinc-500 underline underline-offset-4 hover:text-zinc-900">Credit ledger</Link>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {[
            { title: 'Generate', text: 'Provide consent and upload a portrait for a selected piece.', icon: Sparkles },
            { title: 'Only pay on success', text: 'A failed or timed-out inference leaves the balance unchanged.', icon: ShieldCheck },
            { title: 'Delete anytime', text: 'Remove a preview immediately or withdraw consent to purge every image.', icon: Check },
          ].map((item) => (
            <div key={item.title} className="rounded-lg border border-zinc-200 bg-white p-4">
              <item.icon className="h-4 w-4 text-zinc-500" />
              <p className="mt-3 text-xs font-medium text-zinc-900">{item.title}</p>
              <p className="mt-1 text-[11px] leading-5 text-zinc-500">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      {user && balance?.recentLedger?.length ? (
        <section className="mt-12">
          <h2 className="text-sm font-semibold text-zinc-900">Recent credit activity</h2>
          <div className="mt-3 space-y-2 sm:hidden">
            {balance.recentLedger.slice(0, 10).map((entry) => (
              <div key={entry.id} className="rounded-lg border border-zinc-200 bg-white p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-zinc-900">{humanize(entry.entryType)}</p>
                    <p className="mt-0.5 text-[11px] text-zinc-500">{formatDate(entry.createdAt)}</p>
                  </div>
                  <p className={cn('shrink-0 text-xs font-medium tabular-nums', entry.creditsDelta < 0 ? 'text-zinc-500' : 'text-emerald-700')}>
                    {entry.creditsDelta > 0 ? '+' : ''}{entry.creditsDelta}
                  </p>
                </div>
                <p className="mt-2 line-clamp-2 text-[11px] leading-5 text-zinc-500">{entry.note ?? '—'}</p>
              </div>
            ))}
          </div>
          <Card className="mt-3 hidden overflow-hidden sm:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Note</TableHead>
                  <TableHead className="text-right">Credits</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {balance.recentLedger.slice(0, 10).map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="text-xs text-zinc-500">{formatDate(entry.createdAt)}</TableCell>
                    <TableCell className="text-xs">{humanize(entry.entryType)}</TableCell>
                    <TableCell className="max-w-70 truncate text-xs text-zinc-500">{entry.note ?? '—'}</TableCell>
                    <TableCell className={cn('text-right text-xs font-medium tabular-nums', entry.creditsDelta < 0 ? 'text-zinc-500' : 'text-emerald-700')}>
                      {entry.creditsDelta > 0 ? '+' : ''}{entry.creditsDelta}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </section>
      ) : null}

      <Dialog open={Boolean(selectedOffer)} onOpenChange={(open) => (!open ? setSelectedOffer(null) : undefined)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Purchase {selectedOffer?.name}</DialogTitle>
            <DialogDescription>
              {selectedOffer ? `${formatNumber(selectedOffer.credits)} credits · ${formatVnd(selectedOffer.priceVnd)} · valid ${selectedOffer.validityDays} days` : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 px-5 pb-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-zinc-500">Payment method</p>
            {[
              { value: 'VNPAY' as PaymentMethod, title: 'VNPay sandbox', icon: CreditCard },
              { value: 'BANK_TRANSFER_QR' as PaymentMethod, title: 'Bank transfer QR', icon: QrCode },
            ].map((option) => (
              <label key={option.value} className={cn('flex cursor-pointer items-center gap-3 rounded-md border p-3', paymentMethod === option.value ? 'border-zinc-900 bg-zinc-50' : 'border-zinc-200')}>
                <input type="radio" checked={paymentMethod === option.value} onChange={() => setPaymentMethod(option.value)} className="h-4 w-4 accent-zinc-900" />
                <option.icon className="h-4 w-4 text-zinc-500" />
                <span className="text-sm text-zinc-800">{option.title}</span>
              </label>
            ))}
            <Separator />
            <DialogFooter className="px-0 pb-0">
              <Button variant="outline" onClick={() => setSelectedOffer(null)}>Cancel</Button>
              <Button loading={purchaseMutation.isPending} onClick={() => purchaseMutation.mutate()}>
                Continue to payment
                <ArrowRight className="h-4 w-4" />
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
