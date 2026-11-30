import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Boxes, Plus, Search } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { formatNumber, formatVnd } from '@/lib/format';
import { useToast } from '@/components/ui/toast';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingState } from '@/components/shared/loading-state';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { StockMovementLogPage } from '@/features/admin/inventory/StockMovementLogPage';

export function StockIntakePage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [productId, setProductId] = useState('');
  const [variantId, setVariantId] = useState('');
  const [skuFilter, setSkuFilter] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [referenceCode, setReferenceCode] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const productsQuery = useQuery({
    queryKey: ['admin', 'products', 'intake-options'],
    queryFn: () => api.admin.products.list({ page: 0, size: 100 }),
  });

  const productDetailQuery = useQuery({
    queryKey: ['admin', 'product', productId],
    queryFn: () => api.admin.products.get(productId),
    enabled: Boolean(productId),
  });

  const products = productsQuery.data?.content ?? [];
  const variants = useMemo(() => productDetailQuery.data?.variants ?? [], [productDetailQuery.data]);
  const selectedVariant = variants.find((variant) => variant.id === variantId) ?? null;

  const visibleVariants = useMemo(() => {
    const term = skuFilter.trim().toLowerCase();
    const matching = term
      ? variants.filter(
          (variant) =>
            variant.sku.toLowerCase().includes(term) ||
            variant.color.toLowerCase().includes(term) ||
            variant.size.toLowerCase() === term,
        )
      : variants;
    if (selectedVariant && !matching.some((variant) => variant.id === selectedVariant.id)) {
      return [selectedVariant, ...matching];
    }
    return matching;
  }, [variants, skuFilter, selectedVariant]);

  useEffect(() => {
    const term = skuFilter.trim().toLowerCase();
    if (!term || variants.length === 0) return;
    const exact = variants.find((variant) => variant.sku.toLowerCase() === term);
    if (exact && exact.id !== variantId) setVariantId(exact.id);
  }, [skuFilter, variants, variantId]);

  const intakeMutation = useMutation({
    mutationFn: (input: { variantId: string; quantity: number; referenceCode?: string; note?: string }) =>
      api.admin.inventory.intake(input),
    onSuccess: (movement) => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'inventory', 'movements'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'product', productId] });
      toast({
        title: 'Stock received',
        description: `${formatNumber(movement.quantityDelta)} units added to ${movement.sku}.`,
        variant: 'success',
      });
      setQuantity('1');
      setReferenceCode('');
      setNote('');
      setErrors({});
    },
    onError: (error: Error) => {
      const message = error instanceof ApiError ? error.message : 'The intake could not be recorded. Please try again.';
      setErrors({ form: message });
      toast({ title: 'Intake failed', description: message, variant: 'error' });
    },
  });

  const handleProductChange = (nextProductId: string) => {
    setProductId(nextProductId);
    setVariantId('');
    setSkuFilter('');
    setErrors({});
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    const parsedQuantity = Number(quantity);

    if (!productId) nextErrors.productId = 'Select the product being received.';
    if (!variantId) nextErrors.variantId = 'Select the variant receiving stock.';
    if (!quantity.trim() || !Number.isInteger(parsedQuantity) || parsedQuantity < 1) {
      nextErrors.quantity = 'Enter a whole quantity of 1 or more.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !variantId) return;

    intakeMutation.mutate({
      variantId,
      quantity: parsedQuantity,
      referenceCode: referenceCode.trim() || undefined,
      note: note.trim() || undefined,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inventory"
        title="Stock intake"
        description="Receive warehouse stock against a specific variant. Every receipt is written to the movement ledger."
        actions={
          <Link to="/admin/products" className={buttonVariants({ variant: 'outline' })}>
            Manage products
          </Link>
        }
      />

      <Card>
        <div className="border-b border-zinc-100 p-4">
          <p className="text-sm font-semibold text-zinc-900">Receive stock</p>
          <p className="mt-1 text-[11px] leading-5 text-zinc-500">
            Choose the product, narrow by SKU if needed, then confirm the variant and quantity.
          </p>
        </div>

        {productsQuery.isLoading ? (
          <LoadingState label="Loading products" />
        ) : productsQuery.isError ? (
          <div className="p-4">
            <ErrorState
              title="Products could not load"
              description="Stock cannot be received until the product catalogue loads."
              onRetry={() => productsQuery.refetch()}
            />
          </div>
        ) : products.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={Boxes}
              title="No products to receive"
              description="Create a product with at least one variant before recording warehouse stock."
              action={
                <Link to="/admin/products" className={buttonVariants()}>
                  
                    <Plus className="h-4 w-4" />
                    Create product
                </Link>
              }
            />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5 p-5">
            {errors.form ? (
              <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {errors.form}
              </div>
            ) : null}

            <div className="grid gap-4 lg:grid-cols-2">
              <div>
                <Label htmlFor="intake-product">Product</Label>
                <div className="mt-1.5">
                  <Select
                    id="intake-product"
                    value={productId}
                    onChange={(event) => handleProductChange(event.target.value)}
                  >
                    <option value="">Select a product</option>
                    {products.map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.name} · {product.category}
                      </option>
                    ))}
                  </Select>
                </div>
                {errors.productId ? (
                  <p className="mt-1 text-[11px] text-red-600">{errors.productId}</p>
                ) : (
                  <p className="mt-1 text-[11px] text-zinc-500">
                    {productsQuery.data && productsQuery.data.totalElements > products.length
                      ? `Showing the first ${products.length} of ${formatNumber(productsQuery.data.totalElements)} products.`
                      : 'Only products with an existing variant can receive stock.'}
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="intake-sku">Find by SKU</Label>
                <div className="relative mt-1.5">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <Input
                    id="intake-sku"
                    value={skuFilter}
                    onChange={(event) => setSkuFilter(event.target.value)}
                    placeholder="Filter variants by SKU, colour, or size"
                    className="pl-9"
                    autoComplete="off"
                    disabled={!productId}
                  />
                </div>
                <p className="mt-1 text-[11px] text-zinc-500">An exact SKU match selects the variant automatically.</p>
              </div>
            </div>

            <div>
              <Label htmlFor="intake-variant">Variant</Label>
              <div className="mt-1.5">
                <Select
                  id="intake-variant"
                  value={variantId}
                  onChange={(event) => setVariantId(event.target.value)}
                  disabled={!productId || productDetailQuery.isLoading}
                >
                  <option value="">
                    {!productId
                      ? 'Select a product first'
                      : productDetailQuery.isLoading
                        ? 'Loading variants'
                        : visibleVariants.length === 0
                          ? 'No variants match that filter'
                          : 'Select a variant'}
                  </option>
                  {visibleVariants.map((variant) => (
                    <option key={variant.id} value={variant.id}>
                      {variant.sku} · {variant.color} / {variant.size} · {formatNumber(variant.availableQty)} available
                    </option>
                  ))}
                </Select>
              </div>
              {errors.variantId ? (
                <p className="mt-1 text-[11px] text-red-600">{errors.variantId}</p>
              ) : productDetailQuery.isError ? (
                <p className="mt-1 text-[11px] text-red-600">Variants could not load. Refresh and try again.</p>
              ) : null}
            </div>

            {selectedVariant ? (
              <div className="grid gap-3 rounded-md border border-zinc-200 bg-zinc-50 p-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-500">SKU</p>
                  <p className="mt-1 font-mono text-xs text-zinc-900">{selectedVariant.sku}</p>
                </div>
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-500">Colour / size</p>
                  <p className="mt-1 text-xs text-zinc-900">
                    {selectedVariant.color} / {selectedVariant.size}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-500">Available now</p>
                  <p className="mt-1 text-xs text-zinc-900 tabular-nums">
                    {formatNumber(selectedVariant.availableQty)} units
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-500">Unit price</p>
                  <p className="mt-1 text-xs text-zinc-900 tabular-nums">{formatVnd(selectedVariant.priceVnd)}</p>
                </div>
                <div className="sm:col-span-2 lg:col-span-4">
                  <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-500">Variant ID</p>
                  <p className="mt-1 truncate font-mono text-[11px] text-zinc-500">{selectedVariant.id}</p>
                </div>
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="intake-quantity">Quantity</Label>
                <Input
                  id="intake-quantity"
                  type="number"
                  min={1}
                  step={1}
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  className="mt-1.5 tabular-nums"
                />
                {errors.quantity ? <p className="mt-1 text-[11px] text-red-600">{errors.quantity}</p> : null}
              </div>
              <div>
                <Label htmlFor="intake-reference">Reference code</Label>
                <Input
                  id="intake-reference"
                  value={referenceCode}
                  onChange={(event) => setReferenceCode(event.target.value)}
                  placeholder="PO-2026-018"
                  className="mt-1.5 font-mono text-xs"
                  autoComplete="off"
                />
                <p className="mt-1 text-[11px] text-zinc-500">Optional purchase order or delivery note reference.</p>
              </div>
            </div>

            <div>
              <Label htmlFor="intake-note">Note</Label>
              <Textarea
                id="intake-note"
                rows={2}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Supplier, condition, or receiving notes."
                className="mt-1.5"
              />
            </div>

            <div className="flex flex-col gap-3 border-t border-zinc-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="max-w-xl text-[11px] leading-5 text-zinc-500">
                Intake entries cannot be edited. Corrections require a manager-approved stock adjustment.
              </p>
              <Button type="submit" loading={intakeMutation.isPending}>
                <Plus className="h-4 w-4" />
                Record intake
              </Button>
            </div>
          </form>
        )}
      </Card>

      <StockMovementLogPage embedded />
    </div>
  );
}
