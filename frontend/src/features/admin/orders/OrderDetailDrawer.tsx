import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Clock, PackageCheck, Truck, XCircle } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { formatDateTime, formatVnd, humanize } from '@/lib/format';
import { useToast } from '@/components/ui/toast';
import { Sheet } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingState } from '@/components/shared/loading-state';
import { ProductImage } from '@/components/shared/product-image';
import { StatusBadge } from '@/components/shared/status-badge';
import type { PaymentMethod } from '@/types';

type TransitionAction = 'confirm' | 'prepare' | 'complete' | 'cancel';

const transitionLabels: Record<TransitionAction, string> = {
  confirm: 'Order confirmed',
  prepare: 'Order moved to preparing',
  complete: 'Order completed',
  cancel: 'Order cancelled',
};

const paymentMethodLabels: Record<PaymentMethod, string> = {
  COD: 'Cash on delivery',
  BANK_TRANSFER_QR: 'Bank transfer QR',
  VNPAY: 'VNPAY',
};

export function OrderDetailDrawer({
  orderId,
  open,
  onOpenChange,
  autoShip = false,
}: {
  orderId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  autoShip?: boolean;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [shipOpen, setShipOpen] = useState(false);
  const [carrierName, setCarrierName] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [shipError, setShipError] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);

  const orderQuery = useQuery({
    queryKey: ['admin', 'order', orderId],
    queryFn: () => {
      if (!orderId) throw new Error('Order id is required');
      return api.admin.orders.get(orderId);
    },
    enabled: open && Boolean(orderId),
  });

  const order = orderQuery.data;

  useEffect(() => {
    setShipOpen(Boolean(open && autoShip));
    setCancelOpen(false);
    setCarrierName('');
    setTrackingNumber('');
    setShipError(null);
  }, [open, orderId, autoShip]);

  const transitionMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: TransitionAction }) => {
      if (action === 'confirm') return api.admin.orders.confirm(id);
      if (action === 'prepare') return api.admin.orders.prepare(id);
      if (action === 'complete') return api.admin.orders.complete(id);
      return api.admin.orders.cancel(id);
    },
    onSuccess: (updated, variables) => {
      queryClient.setQueryData(['admin', 'order', updated.id], updated);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] });
      setCancelOpen(false);
      toast({
        title: transitionLabels[variables.action],
        description: `${updated.orderCode} is now ${humanize(updated.status).toLowerCase()}.`,
        variant: 'success',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Order could not be updated',
        description: error instanceof ApiError ? error.message : 'Please try again.',
        variant: 'error',
      });
    },
  });

  const shipMutation = useMutation({
    mutationFn: (input: { id: string; carrierName: string; trackingNumber: string }) =>
      api.admin.orders.ship(input.id, {
        carrierName: input.carrierName,
        trackingNumber: input.trackingNumber,
      }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['admin', 'order', updated.id], updated);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] });
      setShipOpen(false);
      setShipError(null);
      toast({
        title: 'Order shipped',
        description: `${updated.orderCode} is on its way with ${updated.carrierName ?? 'the carrier'}.`,
        variant: 'success',
      });
    },
    onError: (error: Error) => {
      const message = error instanceof ApiError ? error.message : 'Shipment could not be recorded. Please try again.';
      setShipError(message);
      toast({ title: 'Shipment failed', description: message, variant: 'error' });
    },
  });

  const handleShip = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!order) return;
    if (!carrierName.trim() || !trackingNumber.trim()) {
      setShipError('Carrier and tracking number are required.');
      return;
    }
    setShipError(null);
    shipMutation.mutate({
      id: order.id,
      carrierName: carrierName.trim(),
      trackingNumber: trackingNumber.trim(),
    });
  };

  const canCancel = order ? ['NEW', 'CONFIRMED', 'PREPARING'].includes(order.status) : false;
  const transitionPending = transitionMutation.isPending;

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange} widthClassName="max-w-xl">
        <div className="flex h-full flex-col">
          <header className="border-b border-zinc-200 p-5 pr-12">
            <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-zinc-500">Fulfilment</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h2 className="font-mono text-lg font-semibold tracking-tight text-zinc-900">
                {order?.orderCode ?? 'Order'}
              </h2>
              {order ? (
                <>
                  <StatusBadge status={order.status} />
                  <StatusBadge status={order.paymentStatus} />
                </>
              ) : null}
            </div>
            {order ? (
              <p className="mt-1 text-[11px] text-zinc-500">
                Placed {formatDateTime(order.createdAt)} · Updated {formatDateTime(order.updatedAt)}
              </p>
            ) : null}
          </header>

          <div className="flex-1 overflow-y-auto">
            {orderQuery.isLoading ? (
              <LoadingState label="Loading order" />
            ) : orderQuery.isError ? (
              <div className="p-5">
                <ErrorState
                  title="Order could not load"
                  description="Check the API connection and try again."
                  onRetry={() => orderQuery.refetch()}
                />
              </div>
            ) : order ? (
              <div className="space-y-6 p-5">
                <section>
                  <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500">Customer</h3>
                  <div className="mt-3 grid gap-4 sm:grid-cols-2">
                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-400">Recipient</p>
                      <p className="mt-1 text-sm font-medium text-zinc-900">{order.recipientName}</p>
                      <p className="text-xs text-zinc-600 tabular-nums">{order.recipientPhone}</p>
                      <p className="mt-0.5 text-[11px] text-zinc-500">{order.customerEmail ?? 'Guest checkout'}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-400">Shipping address</p>
                      <p className="mt-1 whitespace-pre-line text-xs leading-5 text-zinc-600">
                        {order.shippingAddress}
                      </p>
                    </div>
                  </div>
                </section>

                <section>
                  <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500">Payment</h3>
                  <div className="mt-3 rounded-md border border-zinc-200">
                    <div className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs">
                      <span className="text-zinc-500">Method</span>
                      <span className="text-zinc-900">{paymentMethodLabels[order.paymentMethod]}</span>
                    </div>
                    <Separator />
                    <div className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs">
                      <span className="text-zinc-500">Status</span>
                      <StatusBadge status={order.paymentStatus} />
                    </div>
                  </div>
                </section>

                <section>
                  <div className="flex items-center justify-between">
                    <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                      Items · {order.items.length}
                    </h3>
                    <span className="text-[11px] text-zinc-500 tabular-nums">{formatVnd(order.totalVnd)} total</span>
                  </div>
                  <ul className="mt-3 divide-y divide-zinc-100 rounded-md border border-zinc-200">
                    {order.items.map((item) => (
                      <li key={item.id} className="flex gap-3 p-3">
                        <ProductImage
                          storageKey={item.thumbnailKey}
                          alt={item.productName}
                          className="h-16 w-12 shrink-0 rounded border border-zinc-200"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-zinc-900">{item.productName}</p>
                          <p className="mt-0.5 font-mono text-[11px] text-zinc-500">{item.sku}</p>
                          <p className="mt-0.5 text-[11px] uppercase tracking-[0.08em] text-zinc-500">
                            {item.color} / {item.size} · Qty {item.quantity}
                          </p>
                          <p className="mt-1 text-[11px] text-zinc-500 tabular-nums">
                            {formatVnd(item.unitPriceVnd)} per unit
                          </p>
                        </div>
                        <span className="text-xs font-medium text-zinc-900 tabular-nums">
                          {formatVnd(item.lineTotalVnd)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-3 rounded-md border border-zinc-200 bg-zinc-50 p-3">
                    <div className="flex items-center justify-between text-xs text-zinc-600">
                      <span>Subtotal</span>
                      <span className="tabular-nums">{formatVnd(order.subtotalVnd)}</span>
                    </div>
                    {order.discountVnd > 0 ? (
                      <div className="mt-1 flex items-center justify-between text-xs text-zinc-600">
                        <span>Discount</span>
                        <span className="tabular-nums">-{formatVnd(order.discountVnd)}</span>
                      </div>
                    ) : null}
                    <Separator className="my-2" />
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-zinc-900">Total</span>
                      <span className="font-semibold text-zinc-900 tabular-nums">{formatVnd(order.totalVnd)}</span>
                    </div>
                  </div>
                </section>

                {order.reservationExpiresAt ? (
                  <div className="flex gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.7} />
                    <div>
                      <p className="font-medium">Stock reservation</p>
                      <p className="mt-0.5 leading-5">
                        Held until {formatDateTime(order.reservationExpiresAt)}.{' '}
                        {order.status === 'NEW'
                          ? 'Confirm the order before the hold expires.'
                          : 'Retained from checkout for audit.'}
                      </p>
                    </div>
                  </div>
                ) : null}

                {order.carrierName || order.trackingNumber ? (
                  <div className="flex gap-2 rounded-md border border-zinc-200 p-3 text-xs text-zinc-600">
                    <Truck className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" strokeWidth={1.7} />
                    <div>
                      <p className="font-medium text-zinc-900">Carrier</p>
                      <p className="mt-0.5">{order.carrierName ?? 'Not recorded'}</p>
                      <p className="mt-0.5 font-mono text-[11px]">{order.trackingNumber ?? 'No tracking number'}</p>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          {order ? (
            <div className="border-t border-zinc-200 p-5">
              {shipOpen && order.status === 'PREPARING' ? (
                <form onSubmit={handleShip} className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label htmlFor="ship-carrier">Carrier</Label>
                      <Input
                        id="ship-carrier"
                        value={carrierName}
                        onChange={(event) => setCarrierName(event.target.value)}
                        placeholder="Viettel Post"
                        className="mt-1.5"
                        autoComplete="off"
                      />
                    </div>
                    <div>
                      <Label htmlFor="ship-tracking">Tracking number</Label>
                      <Input
                        id="ship-tracking"
                        value={trackingNumber}
                        onChange={(event) => setTrackingNumber(event.target.value)}
                        placeholder="VTP-882194"
                        className="mt-1.5 font-mono"
                        autoComplete="off"
                      />
                    </div>
                  </div>
                  {shipError ? <p className="text-[11px] text-red-600">{shipError}</p> : null}
                  <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setShipOpen(false);
                        setShipError(null);
                      }}
                      disabled={shipMutation.isPending}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" loading={shipMutation.isPending}>
                      <Truck className="h-4 w-4" />
                      Confirm shipment
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {order.status === 'NEW' ? (
                      <Button
                        onClick={() => transitionMutation.mutate({ id: order.id, action: 'confirm' })}
                        loading={transitionPending && transitionMutation.variables?.action === 'confirm'}
                      >
                        <Check className="h-4 w-4" />
                        Confirm order
                      </Button>
                    ) : null}
                    {order.status === 'CONFIRMED' ? (
                      <Button
                        onClick={() => transitionMutation.mutate({ id: order.id, action: 'prepare' })}
                        loading={transitionPending && transitionMutation.variables?.action === 'prepare'}
                      >
                        <PackageCheck className="h-4 w-4" />
                        Start preparing
                      </Button>
                    ) : null}
                    {order.status === 'PREPARING' ? (
                      <Button onClick={() => setShipOpen(true)}>
                        <Truck className="h-4 w-4" />
                        Mark shipped
                      </Button>
                    ) : null}
                    {order.status === 'SHIPPED' ? (
                      <Button
                        onClick={() => transitionMutation.mutate({ id: order.id, action: 'complete' })}
                        loading={transitionPending && transitionMutation.variables?.action === 'complete'}
                      >
                        <Check className="h-4 w-4" />
                        Complete order
                      </Button>
                    ) : null}
                    {canCancel ? (
                      <Button
                        variant="ghost"
                        className="text-red-700 hover:bg-red-50"
                        onClick={() => setCancelOpen(true)}
                        disabled={transitionPending}
                      >
                        <XCircle className="h-4 w-4" />
                        Cancel order
                      </Button>
                    ) : null}
                  </div>
                  <p className="text-[11px] leading-5 text-zinc-500">
                    Status flow: New, Confirmed, Preparing, Shipped, Completed. Cancellation is only available before
                    shipment. Online orders must be paid before confirmation.
                  </p>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </Sheet>

      <ConfirmDialog
        open={cancelOpen}
        title="Cancel this order?"
        description="Reserved stock will be released. If the order was already paid, a manager approval for the refund is created."
        confirmLabel="Cancel order"
        destructive
        loading={transitionMutation.isPending}
        onConfirm={() => {
          if (order) transitionMutation.mutate({ id: order.id, action: 'cancel' });
        }}
        onOpenChange={setCancelOpen}
      />
    </>
  );
}
