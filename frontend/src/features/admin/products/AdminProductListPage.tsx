import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Search, Shirt } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { formatNumber, formatVnd } from '@/lib/format';
import { useDebouncedValue } from '@/features/admin/admin-utils';
import { ProductFormModal } from '@/features/admin/products/ProductFormModal';
import { PageHeader } from '@/components/shared/page-header';
import { Pagination } from '@/components/shared/pagination';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingState } from '@/components/shared/loading-state';
import { PriceDisplay } from '@/components/shared/price-display';
import { ProductImage } from '@/components/shared/product-image';
import { StatusBadge } from '@/components/shared/status-badge';
import { useToast } from '@/components/ui/toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { ProductDetail, ProductStatus, ProductSummary } from '@/types';

type ModalState = { mode: 'create' | 'edit'; product: ProductDetail | null };

const PAGE_SIZE = 12;

export function AdminProductListPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 300);
  const [status, setStatus] = useState<ProductStatus | ''>('');
  const [page, setPage] = useState(0);
  const [modal, setModal] = useState<ModalState | null>(null);
  const [loadingProductId, setLoadingProductId] = useState<string | null>(null);

  const productsQuery = useQuery({
    queryKey: ['admin', 'products', { q: debouncedSearch, status, page }],
    queryFn: () =>
      api.admin.products.list({
        q: debouncedSearch.trim() || undefined,
        status: status === '' ? undefined : status,
        page,
        size: PAGE_SIZE,
      }),
  });

  const openCreate = () => setModal({ mode: 'create', product: null });

  const openEdit = async (product: ProductSummary) => {
    setLoadingProductId(product.id);
    try {
      const detail = await queryClient.query({
        queryKey: ['admin', 'product', product.id],
        queryFn: () => api.admin.products.get(product.id),
        staleTime: 0,
      });
      setModal({ mode: 'edit', product: detail });
    } catch (error) {
      toast({
        title: 'Product could not be opened',
        description: error instanceof ApiError ? error.message : 'Please try again.',
        variant: 'error',
      });
    } finally {
      setLoadingProductId(null);
    }
  };

  const products = productsQuery.data?.content ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Catalogue"
        title="Products"
        description="Maintain storefront records, price points, and the size and colour matrix. Staff price changes are routed to manager approval."
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Create product
          </Button>
        }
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
              placeholder="Search by name or slug"
              className="pl-9"
              aria-label="Search products"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as ProductStatus | '');
                setPage(0);
              }}
              className="h-9 w-40 text-xs"
              aria-label="Filter products by status"
            >
              <option value="">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="HIDDEN">Hidden</option>
            </Select>
            <p className="ml-1 text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400 tabular-nums">
              {productsQuery.data ? `${formatNumber(productsQuery.data.totalElements)} products` : 'Loading'}
            </p>
          </div>
        </div>

        {productsQuery.isLoading ? (
          <LoadingState label="Loading products" />
        ) : productsQuery.isError ? (
          <div className="p-5">
            <ErrorState
              title="Products could not load"
              description="Check the API connection and try again."
              onRetry={() => productsQuery.refetch()}
            />
          </div>
        ) : products.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={Shirt}
              title={search || status ? 'No products match those filters' : 'No products yet'}
              description={
                search || status
                  ? 'Try another search term or clear the status filter.'
                  : 'Create the first product to populate the storefront catalogue.'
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
                ) : (
                  <Button onClick={openCreate}>
                    <Plus className="h-4 w-4" />
                    Create product
                  </Button>
                )
              }
            />
          </div>
        ) : (
          <>
            <Table className="min-w-230">
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead className="text-right">Availability</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((product) => {
                  const available = product.totalAvailableQty;
                  return (
                    <TableRow
                      key={product.id}
                      className="cursor-pointer"
                      onClick={() => void openEdit(product)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <ProductImage
                            storageKey={product.thumbnailKey}
                            alt={product.name}
                            className="h-14 w-11 shrink-0 rounded border border-zinc-200"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-zinc-900">{product.name}</p>
                            <p className="mt-0.5 truncate font-mono text-[11px] text-zinc-500">{product.slug}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="neutral">{product.category}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <PriceDisplay
                          value={product.basePriceVnd}
                          className="text-sm font-medium text-zinc-900"
                        />
                        {product.minPriceVnd !== product.basePriceVnd ? (
                          <p className="mt-0.5 text-[10px] text-zinc-500 tabular-nums">
                            From {formatVnd(product.minPriceVnd)}
                          </p>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge
                          variant={available === 0 ? 'danger' : available <= 10 ? 'warning' : 'success'}
                          className="tabular-nums"
                        >
                          {formatNumber(available)} units
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={product.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          loading={loadingProductId === product.id}
                          onClick={(event) => {
                            event.stopPropagation();
                            void openEdit(product);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>

            <div className="px-4 pb-4">
              <Pagination
                page={productsQuery.data?.page ?? 0}
                totalPages={productsQuery.data?.totalPages ?? 0}
                totalElements={productsQuery.data?.totalElements}
                onPageChange={(next) => setPage(next)}
              />
            </div>
          </>
        )}
      </Card>

      <ProductFormModal
        open={modal !== null}
        onOpenChange={(open) => {
          if (!open) setModal(null);
        }}
        mode={modal?.mode ?? 'create'}
        product={modal?.product ?? null}
      />
    </div>
  );
}
