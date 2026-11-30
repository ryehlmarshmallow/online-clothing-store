import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { LucideIcon } from 'lucide-react';
import {
  Check,
  ChevronRight,
  PackageCheck,
  Search,
  ShoppingCart,
  Truck,
  XCircle,
} from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { formatDateTime, formatNumber, formatVnd, humanize } from '@/lib/format';
import { useDebouncedValue } from '@/features/admin/admin-utils';
import { OrderDetailDrawer } from '@/features/admin/orders/OrderDetailDrawer';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingState } from '@/components/shared/loading-state';
import { StatusBadge } from '@/components/shared/status-badge';
import { useToast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { Order, OrderStatus } from '@/types';

type QuickAction = 'confirm' | 'prepare' | 'complete' | 'cancel';

const PAGE_SIZE = 12;

const ORDER_STATUSES: OrderStatus[] = [
  'NEW',
  'CONFIRMED',
  'PREPARING',
  'SHIPPED',
  'COMPLETED',
  'CANCELLED',
  'EXPIRED',
];

const quickActions: Partial<
  Record<OrderStatus, { label: string; icon: LucideIcon; action: Extract<QuickAction, 'confirm' | 'prepare' | 'complete'> }>
> = {
  NEW: { label: 'Confirm', icon: Check, action: 'confirm' },
  CONFIRMED: { label: 'Prepare', icon: PackageCheck, action: 'prepare' },
  SHIPPED: { label: 'Complete', icon: Check, action: 'complete' },
};

const quickLabels: Record<QuickAction, string> = {
  confirm: 'Order confirmed',
  prepare: 'Order moved to preparing',
  complete: 'Order completed',
  cancel: 'Order cancelled',
};

export function FulfillmentQueuePage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);
  const [status, setStatus] = useState<OrderStatus | ''>('');
  const [page, setPage] = useState(0);
  const [drawer, setDrawer] = useState<{ orderId: string; autoShip: boolean } | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);

  const ordersQuery = useQuery({
    queryKey: ['admin', 'orders', { status, q: debouncedSearch, page }],
    queryFn: () =>
      api.admin.orders.list({
        status: status === '' ? undefined : status,
        q: debouncedSearch.trim() || undefined,
        page,
        size: PAGE_SIZE,
      }),
  });

  const quickMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: QuickAction }) => {
      if (action === 'confirm') return api.admin.orders.confirm(id);
      if (action === 'prepare') return api.admin.orders.prepare(id);
      if (action === 'complete') return api.admin.orders.complete(id);
      return api.admin.orders.cancel(id);
    },
    onSuccess: (updated, variables) => {
      queryClient.setQueryData(['admin', 'order', updated.id], updated);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] });
      setCancelTarget(null);
      toast({
        title: quickLabels[variables.action],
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

  const orders = ordersQuery.data?.content ?? [];

  const runQuickAction = (order: Order) => {
    if (order.status === 'PREPARING') {
      setDrawer({ orderId: order.id, autoShip: true });
      return;
    }
    const quick = quickActions[order.status];
    if (quick) quickMutation.mutate({ id: order.id, action: quick.action });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Orders"
        title="Fulfilment queue"
        description="Confirm payment, prepare parcels, and hand shipments to the carrier. Every transition is audited against reserved stock."
      />

      <Card>
        <div className="flex flex-col gap-3 border-b border-zinc-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <Input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(0);
              }}
              placeholder="Search code, name, or phone"
              className="pl-9"
              aria-label="Search orders"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as OrderStatus | '');
                setPage(0);
              }}
              className="h-9 w-40 text-xs"
              aria-label="Filter orders by status"
            >
              <option value="">All statuses</option>
              {ORDER_STATUSES.map((option) => (
                <option key={option} value={option}>
                  {humanize(option)}
                </option>
              ))}
            </Select>
            <p className="ml-1 text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400 tabular-nums">
              {ordersQuery.data ? `${formatNumber(ordersQuery.data.totalElements)} orders` : 'Loading'}
            </p>
          </div>
        </div>

        {ordersQuery.isLoading ? (
          <LoadingState label="Loading the fulfilment queue" />
        ) : ordersQuery.isError ? (
          <div className="p-5">
            <ErrorState
              title="Orders could not load"
              description="Check the API connection and try again."
              onRetry={() => ordersQuery.refetch()}
            />
          </div>
        ) : orders.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={ShoppingCart}
              title={search || status ? 'No orders match those filters' : 'No orders in the queue'}
              description={
                search || status
                  ? 'Try another search term or clear the status filter.'
                  : 'New storefront orders will appear here as soon as checkout completes.'
              }
              action={
                search || status ? (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSearch('');
                      setStatus('');
                      setPage(0);
                    }}
                  >
                    Clear filters
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <>
            <Table className="min-w-260">
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead className="text-right">Items</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Placed</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.map((order) => {
                  const quick = quickActions[order.status];
                  const QuickIcon = quick?.icon;
                  const units = order.items.reduce((total, item) => total + item.quantity, 0);
                  const rowPending =
                    quickMutation.isPending && quickMutation.variables?.id === order.id;
                  return (
                    <TableRow
                      key={order.id}
                      className="cursor-pointer"
                      onClick={() => setDrawer({ orderId: order.id, autoShip: false })}
                    >
                      <TableCell>
                        <p className="font-mono text-sm font-medium text-zinc-900">{order.orderCode}</p>
                        {order.utmSource ? (
                          <p className="mt-0.5 text-[10px] uppercase tracking-[0.08em] text-zinc-400">
                            {order.utmSource}
                            {order.utmCampaign ? ` · ${order.utmCampaign}` : ''}
                          </p>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <p className="text-sm text-zinc-900">{order.recipientName}</p>
                        <p className="mt-0.5 text-[11px] text-zinc-500 tabular-nums">{order.recipientPhone}</p>
                      </TableCell>
                      <TableCell className="text-right">
                        <p className="text-sm text-zinc-900 tabular-nums">{formatNumber(units)}</p>
                        <p className="mt-0.5 text-[10px] text-zinc-500">{order.items.length} lines</p>
                      </TableCell>
                      <TableCell className="text-right text-sm font-medium text-zinc-900 tabular-nums">
                        {formatVnd(order.totalVnd)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={order.paymentStatus} />
                        <p className="mt-1 text-[10px] uppercase tracking-[0.08em] text-zinc-500">
                          {humanize(order.paymentMethod)}
                        </p>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={order.status} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-zinc-500">
                        {formatDateTime(order.createdAt)}
                      </TableCell>
                      <TableCell>
                        <div
                          className="flex items-center justify-end gap-1.5"
                          onClick={(event) => event.stopPropagation()}
                        >
                          {order.status === 'PREPARING' ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setDrawer({ orderId: order.id, autoShip: true })}
                            >
                              <Truck className="h-3.5 w-3.5" />
                              Ship
                            </Button>
                          ) : quick && QuickIcon ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              loading={rowPending}
                              onClick={() => runQuickAction(order)}
                            >
                              <QuickIcon className="h-3.5 w-3.5" />
                              {quick.label}
                            </Button>
                          ) : null}
                          {['NEW', 'CONFIRMED', 'PREPARING'].includes(order.status) ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-zinc-400 hover:text-red-700"
                              onClick={() => setCancelTarget(order)}
                              aria-label={`Cancel ${order.orderCode}`}
                            >
                              <XCircle className="h-4 w-4" />
                            </Button>
                          ) : null}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-zinc-400"
                            onClick={() => setDrawer({ orderId: order.id, autoShip: false })}
                            aria-label={`Open ${order.orderCode}`}
                          >
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>

            <div className="px-4 pb-4">
              <Pagination
                page={ordersQuery.data?.page ?? 0}
                totalPages={ordersQuery.data?.totalPages ?? 0}
                totalElements={ordersQuery.data?.totalElements}
                onPageChange={(next) => setPage(next)}
              />
            </div>
          </>
        )}
      </Card>

      <OrderDetailDrawer
        open={drawer !== null}
        orderId={drawer?.orderId ?? null}
        autoShip={drawer?.autoShip ?? false}
        onOpenChange={(open) => {
          if (!open) setDrawer(null);
        }}
      />

      <ConfirmDialog
        open={cancelTarget !== null}
        title={`Cancel ${cancelTarget?.orderCode ?? 'this order'}?`}
        description="Reserved stock is released immediately. If the order was paid, a refund approval is created for a manager."
        confirmLabel="Cancel order"
        destructive
        loading={quickMutation.isPending && quickMutation.variables?.action === 'cancel'}
        onConfirm={() => {
          if (cancelTarget) quickMutation.mutate({ id: cancelTarget.id, action: 'cancel' });
        }}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null);
        }}
      />
    </div>
  );
}
