import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Check, PackageSearch, Search } from 'lucide-react';
import { api } from '@/lib/api';
import { showDemoHelpers } from '@/lib/demo-mode';
import { formatDateTime, formatVnd } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingState } from '@/components/shared/loading-state';
import { StatusBadge } from '@/components/shared/status-badge';
import type { OrderStatus } from '@/types';

const steps: OrderStatus[] = ['NEW', 'CONFIRMED', 'PREPARING', 'SHIPPED', 'COMPLETED'];
const stepLabels: Record<string, string> = {
  NEW: 'Placed',
  CONFIRMED: 'Confirmed',
  PREPARING: 'Preparing',
  SHIPPED: 'Shipped',
  COMPLETED: 'Completed',
};

export function OrderTrackingPage() {
  const [params] = useSearchParams();
  const [orderCode, setOrderCode] = useState(params.get('orderCode') ?? '');
  const [phone, setPhone] = useState('');
  const [submitted, setSubmitted] = useState<{ orderCode: string; phone: string } | null>(null);

  const trackingQuery = useQuery({
    queryKey: ['track-order', submitted],
    queryFn: () => api.orders.track(submitted?.orderCode ?? '', submitted?.phone ?? ''),
    enabled: Boolean(submitted),
    retry: false,
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!orderCode.trim() || !/^0\d{9}$/.test(phone.trim())) return;
    setSubmitted({ orderCode: orderCode.trim(), phone: phone.trim() });
  };

  const order = trackingQuery.data;
  const activeIndex = order ? steps.indexOf(order.status) : -1;

  return (
    <div className="container-page py-12">
      <div className="mx-auto max-w-3xl">
        <div className="text-center">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-500">Order tracking</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">Where is my order?</h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-zinc-500">
            Enter the order code and the phone number used at checkout. No account is required.
          </p>
        </div>

        <Card className="mt-8 p-5">
          <form onSubmit={submit} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div>
              <Label htmlFor="orderCode">Order code</Label>
              <Input id="orderCode" className="mt-2 font-mono" placeholder="ORD-261125-ABC123" value={orderCode} onChange={(event) => setOrderCode(event.target.value.toUpperCase())} />
            </div>
            <div>
              <Label htmlFor="phone">Phone number</Label>
              <Input id="phone" className="mt-2" inputMode="tel" placeholder="0901234567" value={phone} onChange={(event) => setPhone(event.target.value)} />
            </div>
            <Button type="submit" className="h-10">
              <Search className="h-4 w-4" />
              Track
            </Button>
          </form>
          {showDemoHelpers() ? (
            <p data-demo-helper="true" className="mt-3 text-[10px] leading-5 text-zinc-400">
              Demo guest order phone: 0901234567. Tracking only reveals masked personal details.
            </p>
          ) : null}
        </Card>

        {submitted ? (
          trackingQuery.isLoading ? (
            <LoadingState label="Looking up the order" />
          ) : trackingQuery.isError ? (
            <div className="mt-6">
              <ErrorState
                title="No matching order"
                description="Check the order code and phone number. Both must match the checkout details exactly."
                onRetry={() => trackingQuery.refetch()}
              />
            </div>
          ) : order ? (
            <div className="mt-8 space-y-5">
              <Card className="p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="font-mono text-sm font-medium text-zinc-900">{order.orderCode}</p>
                    <p className="mt-1 text-xs text-zinc-500">Placed {formatDateTime(order.createdAt)}</p>
                    <p className="mt-1 text-xs text-zinc-500">Deliver to {order.recipientName} · {order.maskedPhone}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={order.status} />
                    <StatusBadge status={order.paymentStatus} />
                  </div>
                </div>

                {order.status === 'CANCELLED' || order.status === 'EXPIRED' ? (
                  <div className="mt-5 rounded-md border border-zinc-200 bg-zinc-50 p-4">
                    <p className="text-sm font-medium text-zinc-900">This order is {order.status.toLowerCase()}.</p>
                    <p className="mt-1 text-xs text-zinc-500">Contact support if you need help placing a new order.</p>
                  </div>
                ) : (
                  <div className="mt-6">
                    <ol className="grid grid-cols-5" aria-label="Order progress">
                      {steps.map((step, index) => {
                        const complete = index <= activeIndex;
                        const segmentComplete = index < activeIndex;
                        return (
                          <li key={step} className="relative flex flex-col items-center">
                            {index < steps.length - 1 ? (
                              <span
                                aria-hidden="true"
                                className={cn(
                                  'absolute left-1/2 top-4 h-px w-full -translate-y-1/2',
                                  segmentComplete ? 'bg-zinc-900' : 'bg-zinc-200',
                                )}
                              />
                            ) : null}
                            <div
                              className={cn(
                                'relative z-10 flex h-8 w-8 items-center justify-center rounded-full border text-[10px] font-semibold',
                                complete ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-200 bg-white text-zinc-400',
                              )}
                            >
                              {complete ? <Check className="h-3.5 w-3.5" /> : index + 1}
                            </div>
                            <span
                              className={cn(
                                'mt-2 whitespace-nowrap text-center text-[9px] font-medium uppercase tracking-[0.04em]',
                                complete ? 'text-zinc-900' : 'text-zinc-400',
                              )}
                            >
                              {stepLabels[step]}
                            </span>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                )}

                <div className="mt-5 grid gap-3 text-xs sm:grid-cols-2">
                  <div className="rounded-md border border-zinc-100 bg-zinc-50 p-3">
                    <p className="text-[10px] uppercase tracking-widest text-zinc-400">Ship to</p>
                    <p className="mt-1 text-zinc-700">{order.maskedAddress}</p>
                  </div>
                  <div className="rounded-md border border-zinc-100 bg-zinc-50 p-3">
                    <p className="text-[10px] uppercase tracking-widest text-zinc-400">Carrier</p>
                    <p className="mt-1 text-zinc-700">{order.carrierName ?? 'Not assigned yet'}{order.trackingNumber ? ` · ${order.trackingNumber}` : ''}</p>
                  </div>
                </div>
              </Card>

              <Card className="p-5">
                <h2 className="text-sm font-semibold text-zinc-900">Items</h2>
                <ul className="mt-4 divide-y divide-zinc-100">
                  {order.items.map((item) => (
                    <li key={item.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div>
                        <p className="text-sm text-zinc-900">{item.productName}</p>
                        <p className="mt-0.5 text-[11px] uppercase tracking-[0.08em] text-zinc-500">{item.color} / {item.size} · Qty {item.quantity}</p>
                      </div>
                      <span className="shrink-0 text-sm text-zinc-700 tabular-nums">{formatVnd(item.lineTotalVnd)}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex justify-between border-t border-zinc-100 pt-4 text-sm">
                  <span className="text-zinc-500">Total</span>
                  <span className="font-semibold text-zinc-900 tabular-nums">{formatVnd(order.totalVnd)}</span>
                </div>
              </Card>
            </div>
          ) : (
            <div className="mt-6">
              <EmptyState icon={PackageSearch} title="No order found" description="Check the details and try again." />
            </div>
          )
        ) : null}
      </div>
    </div>
  );
}
