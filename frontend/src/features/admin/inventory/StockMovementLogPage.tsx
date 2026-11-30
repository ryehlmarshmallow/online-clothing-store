import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Boxes, RefreshCw } from 'lucide-react';
import { api } from '@/lib/api';
import { formatDateTime, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { shortId } from '@/features/admin/admin-utils';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingState } from '@/components/shared/loading-state';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const PAGE_SIZE = 10;

export function StockMovementLogPage({
  variantId,
  embedded = false,
}: {
  variantId?: string;
  embedded?: boolean;
}) {
  const [page, setPage] = useState(0);

  useEffect(() => {
    setPage(0);
  }, [variantId]);

  const movementsQuery = useQuery({
    queryKey: ['admin', 'inventory', 'movements', { page, variantId: variantId ?? 'all' }],
    queryFn: () => api.admin.inventory.movements({ page, size: PAGE_SIZE, variantId }),
  });

  const movements = movementsQuery.data?.content ?? [];

  const panel = (
    <Card>
      <div className="flex flex-col gap-3 border-b border-zinc-100 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-zinc-900">Movement log</p>
          <p className="mt-1 text-[11px] leading-5 text-zinc-500">
            Every intake, reservation, release, and deduction recorded against variant stock.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {variantId ? (
            <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-[10px] text-zinc-500">
              Filtered variant
            </span>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => movementsQuery.refetch()}
            disabled={movementsQuery.isFetching}
          >
            <RefreshCw className={cn('h-3.5 w-3.5', movementsQuery.isFetching && 'animate-spin')} />
            Refresh
          </Button>
        </div>
      </div>

      {movementsQuery.isLoading ? (
        <LoadingState label="Loading stock movements" />
      ) : movementsQuery.isError ? (
        <div className="p-4">
          <ErrorState
            title="Movements could not load"
            description="Check the API connection and try again."
            onRetry={() => movementsQuery.refetch()}
          />
        </div>
      ) : movements.length === 0 ? (
        <div className="p-4">
          <EmptyState
            icon={Boxes}
            title="No stock movements"
            description="Intake receipts, order reservations, and return restocks will appear here."
          />
        </div>
      ) : (
        <>
          <Table className="min-w-230">
            <TableHeader>
              <TableRow>
                <TableHead>Type</TableHead>
                <TableHead className="text-right">Change</TableHead>
                <TableHead>Variant</TableHead>
                <TableHead>Reference</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>When</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {movements.map((movement) => (
                <TableRow key={movement.id}>
                  <TableCell>
                    <StatusBadge status={movement.movementType} />
                  </TableCell>
                  <TableCell className="text-right">
                    <span
                      className={cn(
                        'inline-flex text-sm font-medium tabular-nums',
                        movement.quantityDelta > 0
                          ? 'text-emerald-700'
                          : movement.quantityDelta < 0
                            ? 'text-red-700'
                            : 'text-zinc-500',
                      )}
                    >
                      {movement.quantityDelta > 0 ? '+' : ''}
                      {formatNumber(movement.quantityDelta)}
                    </span>
                  </TableCell>
                  <TableCell>
                    <p className="font-mono text-xs text-zinc-900">{movement.sku}</p>
                    <p className="mt-0.5 text-[11px] text-zinc-500">
                      {movement.productName} · {movement.color} / {movement.size}
                    </p>
                  </TableCell>
                  <TableCell>
                    <p className="text-xs text-zinc-700">{movement.referenceCode ?? 'No reference'}</p>
                    {movement.note ? (
                      <p className="mt-0.5 max-w-55 truncate text-[11px] text-zinc-500" title={movement.note}>
                        {movement.note}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    {movement.performedBy ? (
                      <span className="font-mono text-[11px] text-zinc-500" title={movement.performedBy}>
                        {shortId(movement.performedBy)}
                      </span>
                    ) : (
                      <span className="text-[11px] text-zinc-500">System</span>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs text-zinc-500">
                    {formatDateTime(movement.createdAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className="px-4 pb-4">
            <Pagination
              page={movementsQuery.data?.page ?? 0}
              totalPages={movementsQuery.data?.totalPages ?? 0}
              totalElements={movementsQuery.data?.totalElements}
              onPageChange={(next) => setPage(next)}
            />
          </div>
        </>
      )}
    </Card>
  );

  if (embedded) return panel;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inventory"
        title="Stock movement log"
        description="A paginated audit of every stock receipt, reservation, release, and deduction across the catalogue."
      />
      {panel}
    </div>
  );
}
