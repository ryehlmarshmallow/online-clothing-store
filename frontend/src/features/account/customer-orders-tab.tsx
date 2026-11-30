import { useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Package, RotateCcw, Truck, XCircle } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { formatDate, formatDateTime, formatVnd } from '@/lib/format';
import { useToast } from '@/components/ui/toast';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingState } from '@/components/shared/loading-state';
import { ProductImage } from '@/components/shared/product-image';
import { StatusBadge } from '@/components/shared/status-badge';
import { ReturnRequestModal } from '@/features/account/return-request-modal';
import type { Order } from '@/types';

export function CustomerOrdersTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);
  const [returnTarget, setReturnTarget] = useState<Order | null>(null);

  const ordersQuery = useQuery({ queryKey: ['orders', 'my'], queryFn: api.orders.my });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => api.orders.cancel(id),
    onSuccess: (order) => {
      setCancelTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      toast({ title: 'Order cancelled', description: `${order.orderCode} was cancelled and stock was released.`, variant: 'success' });
    },
    onError: (error: unknown) => {
      toast({
        title: 'Order could not be cancelled',
        description: error instanceof ApiError ? error.message : 'Please contact support.',
        variant: 'error',
      });
    },
  });

  if (ordersQuery.isLoading) return <LoadingState label="Loading your orders" />;
  if (ordersQuery.isError) return <ErrorState title="Orders could not load" onRetry={() => ordersQuery.refetch()} />;

  const orders = ordersQuery.data ?? [];
  if (orders.length === 0) {
    return (
      <EmptyState
        icon={Package}
        title="No orders yet"
        description="Your orders, tracking, cancellations, and return requests will appear here."
        action={<Link to="/" className={buttonVariants()}>Browse the collection</Link>}
      />
    );
  }

  return (
    <>
      <div className="space-y-4">
        {orders.map((order) => (
          <Card key={order.id} className="overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-zinc-100 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-mono text-sm font-medium text-zinc-900">{order.orderCode}</p>
                  <StatusBadge status={order.status} />
                  <StatusBadge status={order.paymentStatus} />
                </div>
                <p className="mt-1 text-[11px] text-zinc-500">Placed {formatDate(order.createdAt)} · {order.paymentMethod.replaceAll('_', ' ')}</p>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  to={`/track?orderCode=${encodeURIComponent(order.orderCode)}`}
                  className={buttonVariants({ variant: 'outline', size: 'sm' })}
                >
                  <Truck className="h-3.5 w-3.5" />
                  Track
                </Link>
                {order.canCancel ? (
                  <Button variant="ghost" size="sm" className="text-red-700 hover:bg-red-50" onClick={() => setCancelTarget(order)}>
                    <XCircle className="h-3.5 w-3.5" />
                    Cancel
                  </Button>
                ) : null}
                {order.canReturn ? (
                  <Button variant="outline" size="sm" onClick={() => setReturnTarget(order)}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    Return
                  </Button>
                ) : null}
              </div>
            </div>
            <div className="p-4">
              <ul className="divide-y divide-zinc-100">
                {order.items.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <ProductImage storageKey={item.thumbnailKey} alt={item.productName} className="h-16 w-12 shrink-0 rounded" />
                    <div className="min-w-0 flex-1">
                      <Link to={`/products/${item.productSlug}`} className="truncate text-sm text-zinc-900 hover:underline">{item.productName}</Link>
                      <p className="mt-0.5 text-[11px] uppercase tracking-[0.08em] text-zinc-500">{item.color} / {item.size} · Qty {item.quantity}</p>
                    </div>
                    <span className="text-xs text-zinc-700 tabular-nums">{formatVnd(item.lineTotalVnd)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex items-center justify-between border-t border-zinc-100 pt-3 text-sm">
                <span className="text-zinc-500">Total</span>
                <span className="font-semibold text-zinc-900 tabular-nums">{formatVnd(order.totalVnd)}</span>
              </div>
              {order.carrierName ? (
                <p className="mt-2 text-[11px] text-zinc-500">Carrier {order.carrierName}{order.trackingNumber ? ` · ${order.trackingNumber}` : ''}</p>
              ) : null}
              {order.reservationExpiresAt && order.status === 'NEW' ? (
                <p className="mt-2 text-[11px] text-amber-700">Stock held until {formatDateTime(order.reservationExpiresAt)}. Complete payment to confirm.</p>
              ) : null}
            </div>
          </Card>
        ))}
      </div>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => (!open ? setCancelTarget(null) : undefined)}
        title="Cancel this order?"
        description="Reserved stock will be released immediately. Orders cannot be cancelled after shipment."
        confirmLabel="Cancel order"
        destructive
        loading={cancelMutation.isPending}
        onConfirm={() => cancelTarget && cancelMutation.mutate(cancelTarget.id)}
      />
      <ReturnRequestModal
        order={returnTarget}
        open={Boolean(returnTarget)}
        onOpenChange={(open) => (!open ? setReturnTarget(null) : undefined)}
      />
    </>
  );
}
