import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronRight,
  Ruler,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
} from 'lucide-react';
import { api } from '@/lib/api';
import { formatVnd } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useCart } from '@/app/cart-provider';
import { useToast } from '@/components/ui/toast';
import { ProductCard } from '@/features/catalog/product-card';
import { SizeGuideModal } from '@/features/catalog/size-guide-modal';
import { TryOnModal } from '@/features/tryon/try-on-modal';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingState } from '@/components/shared/loading-state';
import { PriceDisplay } from '@/components/shared/price-display';
import { ProductImage } from '@/components/shared/product-image';
import { QuantityStepper } from '@/components/shared/quantity-stepper';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';

export function ProductDetailPage() {
  const { slug = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { addItem } = useCart();
  const { toast } = useToast();
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [tryOnOpen, setTryOnOpen] = useState(false);

  const productQuery = useQuery({
    queryKey: ['product', slug],
    queryFn: () => api.products.get(slug),
    enabled: Boolean(slug),
  });

  const product = productQuery.data;
  const relatedQuery = useQuery({
    queryKey: ['products', 'related', product?.category, product?.id],
    queryFn: () => api.products.list({ category: product?.category, pageSize: 4 }),
    enabled: Boolean(product),
  });

  const productId = product?.id;
  const tryOnRequested = searchParams.get('tryon') === '1';

  // A signed-out visitor returns from login with ?tryon=1; open the fitting room once, then
  // strip the parameter so a refresh or back navigation does not reopen it.
  useEffect(() => {
    if (!product || !tryOnRequested) return;
    setTryOnOpen(true);
    const next = new URLSearchParams(searchParams);
    next.delete('tryon');
    setSearchParams(next, { replace: true });
  }, [product, tryOnRequested, searchParams, setSearchParams]);

  // Reset the selection when a different product arrives; keep it on refetches of the same product.
  useEffect(() => {
    if (!product) return;
    const firstVariant = product.variants.find((variant) => variant.active && variant.availableQty > 0)
      ?? product.variants.find((variant) => variant.active);
    setSelectedColor(firstVariant?.color ?? '');
    setSelectedSize(firstVariant?.size ?? '');
    setQuantity(1);
  }, [slug, productId]);

  const sizesForColor = useMemo(() => {
    if (!product) return [];
    return Array.from(
      new Set(
        product.variants
          .filter((variant) => variant.active && variant.color === selectedColor)
          .map((variant) => variant.size),
      ),
    );
  }, [product, selectedColor]);

  const selectedVariant = useMemo(() => {
    return product?.variants.find(
      (variant) => variant.color === selectedColor && variant.size === selectedSize && variant.active,
    );
  }, [product, selectedColor, selectedSize]);

  const selectColor = (color: string) => {
    if (!product) return;
    setSelectedColor(color);
    const variants = product.variants.filter((variant) => variant.color === color && variant.active);
    const withStock = variants.find((variant) => variant.availableQty > 0);
    if (!variants.some((variant) => variant.size === selectedSize && variant.availableQty > 0)) {
      const fallback = withStock ?? variants[0];
      if (fallback) setSelectedSize(fallback.size);
    }
    setQuantity(1);
  };

  const addToBag = () => {
    if (!product || !selectedVariant) return;
    if (selectedVariant.availableQty <= 0) {
      toast({ title: 'Sold out in this size', description: 'Choose another size or colour.', variant: 'error' });
      return;
    }
    addItem({
      variantId: selectedVariant.id,
      productId: product.id,
      slug: product.slug,
      name: product.name,
      size: selectedVariant.size,
      color: selectedVariant.color,
      colorHex: selectedVariant.colorHex,
      unitPriceVnd: selectedVariant.priceVnd,
      thumbnailKey: product.thumbnailKey,
      maxQty: Math.min(10, selectedVariant.availableQty),
      quantity,
    });
    toast({ title: 'Added to bag', description: `${product.name} · ${selectedVariant.color} / ${selectedVariant.size}`, variant: 'success' });
  };

  if (productQuery.isLoading) {
    return <LoadingState label="Loading the piece" className="py-24" />;
  }
  if (productQuery.isError || !product) {
    return (
      <div className="container-page py-16">
        <ErrorState
          title="This piece is not available"
          description="The product may have been hidden or the link is incorrect."
          onRetry={() => productQuery.refetch()}
        />
        <div className="mt-6 text-center">
          <Link to="/" className="text-sm text-zinc-600 underline underline-offset-4">Back to the collection</Link>
        </div>
      </div>
    );
  }

  const lowStock = selectedVariant && selectedVariant.availableQty > 0 && selectedVariant.availableQty <= 5;
  const soldOut = !selectedVariant || selectedVariant.availableQty <= 0;
  const related = relatedQuery.data?.content.filter((item) => item.id !== product.id).slice(0, 4) ?? [];
  const price = selectedVariant?.priceVnd ?? product.minPriceVnd;

  return (
    <div className="pb-24 lg:pb-0">
      <div className="container-page pt-6">
        <nav className="flex items-center gap-1.5 text-[11px] text-zinc-500" aria-label="Breadcrumb">
          <Link to="/" className="hover:text-zinc-900">Home</Link>
          <ChevronRight className="h-3 w-3" />
          <Link to={`/?category=${encodeURIComponent(product.category)}`} className="hover:text-zinc-900">{product.category}</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="truncate text-zinc-700">{product.name}</span>
        </nav>
      </div>

      <div className="container-page mt-5 grid gap-8 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12">
        <div>
          <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white">
            <ProductImage storageKey={product.thumbnailKey} alt={product.name} className="aspect-[4/5] w-full" />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white">
              <ProductImage storageKey={product.garmentTryOnKey} alt={`${product.name} garment detail`} className="aspect-square w-full" />
            </div>
            <div className="flex flex-col justify-between rounded-lg border border-zinc-200 bg-white p-4">
              <div>
                <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-zinc-400">Product note</p>
                <p className="mt-2 text-xs leading-5 text-zinc-600">{product.fabricSpecs ?? 'Fabric details are listed below.'}</p>
              </div>
              <button
                type="button"
                onClick={() => setTryOnOpen(true)}
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-zinc-900 underline underline-offset-4"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Preview it on you
              </button>
            </div>
          </div>
        </div>

        <div>
          <div className="lg:sticky lg:top-24">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="neutral">{product.category}</Badge>
              {lowStock ? <Badge variant="warning">Only {selectedVariant?.availableQty} left</Badge> : null}
              {soldOut ? <Badge variant="neutral">Sold out in this selection</Badge> : null}
            </div>
            <h1 className="mt-4 text-3xl font-semibold leading-tight tracking-[-0.02em] text-zinc-900">{product.name}</h1>
            <div className="mt-3 flex items-baseline gap-3">
              <PriceDisplay value={price} className="text-xl font-semibold text-zinc-900" />
              <span className="text-xs text-zinc-500">VAT included</span>
            </div>
            <p className="mt-5 text-sm leading-7 text-zinc-600">{product.description}</p>

            <Separator className="my-6" />

            <div>
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-900">Colour</p>
                <p className="text-xs text-zinc-500">{selectedColor || 'Choose a colour'}</p>
              </div>
              <div className="mt-3 flex flex-wrap gap-2.5">
                {product.colors.map((color) => {
                  const variant = product.variants.find((item) => item.color === color);
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => selectColor(color)}
                      aria-label={`Select ${color}`}
                      className={cn(
                        'flex h-9 items-center gap-2 rounded-full border px-3 text-xs transition-colors',
                        selectedColor === color
                          ? 'border-zinc-900 bg-zinc-900 text-white'
                          : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400',
                      )}
                    >
                      <span
                        className="h-3 w-3 rounded-full border border-white/40"
                        style={{ backgroundColor: variant?.colorHex ?? '#d4d4d8' }}
                      />
                      {color}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-900">Size</p>
                <button
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  className="inline-flex items-center gap-1 text-xs text-zinc-500 underline underline-offset-4 hover:text-zinc-900"
                >
                  <Ruler className="h-3.5 w-3.5" />
                  Size guide
                </button>
              </div>
              <div className="mt-3 grid grid-cols-4 gap-2">
                {sizesForColor.map((size) => {
                  const variant = product.variants.find((item) => item.color === selectedColor && item.size === size);
                  const unavailable = !variant || variant.availableQty <= 0;
                  return (
                    <button
                      key={size}
                      type="button"
                      disabled={unavailable}
                      onClick={() => { setSelectedSize(size); setQuantity(1); }}
                      className={cn(
                        'h-10 rounded-md border text-xs font-medium transition-colors',
                        selectedSize === size
                          ? 'border-zinc-900 bg-zinc-900 text-white'
                          : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400',
                        unavailable && 'cursor-not-allowed border-zinc-100 bg-zinc-50 text-zinc-300 line-through hover:border-zinc-100',
                      )}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between gap-3">
              <p className="text-xs text-zinc-500">
                {soldOut ? 'This combination is sold out.' : `${selectedVariant?.availableQty} available · dispatch within 24 hours`}
              </p>
              <QuantityStepper
                value={quantity}
                onChange={setQuantity}
                max={Math.min(10, selectedVariant?.availableQty ?? 1)}
              />
            </div>

            <div className="mt-5 hidden gap-2 sm:flex">
              <Button className="h-11 flex-1" disabled={soldOut} onClick={addToBag}>
                <ShoppingBag className="h-4 w-4" />
                Add to bag
              </Button>
              <Button variant="outline" className="h-11 flex-1" onClick={() => setTryOnOpen(true)}>
                <Sparkles className="h-4 w-4" />
                Virtual try-on
              </Button>
            </div>
            <Button className="mt-5 h-11 w-full sm:hidden" disabled={soldOut} onClick={addToBag}>
              <ShoppingBag className="h-4 w-4" />
              Add to bag · {formatVnd(price)}
            </Button>
            <Button variant="outline" className="mt-2 h-11 w-full sm:hidden" onClick={() => setTryOnOpen(true)}>
              <Sparkles className="h-4 w-4" />
              Virtual try-on
            </Button>

            <div className="mt-6 space-y-3 rounded-lg border border-zinc-200 bg-white p-4">
              <div className="flex items-start gap-3">
                <Truck className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500" />
                <div>
                  <p className="text-xs font-medium text-zinc-900">Delivery</p>
                  <p className="mt-0.5 text-[11px] leading-5 text-zinc-500">Free standard delivery. 2–4 working days nationwide.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500" />
                <div>
                  <p className="text-xs font-medium text-zinc-900">Returns</p>
                  <p className="mt-0.5 text-[11px] leading-5 text-zinc-500">7-day return window with physical inspection.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500" />
                <div>
                  <p className="text-xs font-medium text-zinc-900">Private try-on</p>
                  <p className="mt-0.5 text-[11px] leading-5 text-zinc-500">Portrait deleted after 24 hours. Failures never consume credits.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <section className="container-page mt-16">
        <div className="grid gap-8 border-t border-zinc-200 pt-10 md:grid-cols-3">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">Fabric and construction</h2>
            <p className="mt-3 text-sm leading-7 text-zinc-500">{product.fabricSpecs ?? 'Material details are being finalised.'}</p>
          </div>
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">Fit notes</h2>
            <p className="mt-3 text-sm leading-7 text-zinc-500">
              True to size with a relaxed line. The model is 178 cm and wears size M. If you prefer a closer fit, take one size down.
            </p>
            <button type="button" onClick={() => setSizeGuideOpen(true)} className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-zinc-900 underline underline-offset-4">
              <Ruler className="h-3.5 w-3.5" />
              Open size guide
            </button>
          </div>
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">Care</h2>
            <ul className="mt-3 space-y-2 text-sm leading-6 text-zinc-500">
              <li>Machine wash cold on a gentle cycle.</li>
              <li>Do not bleach. Line dry in shade.</li>
              <li>Warm iron on the reverse if needed.</li>
              <li>Dry clean optional for structured pieces.</li>
            </ul>
          </div>
        </div>
      </section>

      {related.length > 0 ? (
        <section className="container-page mt-16">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-500">Complete the wardrobe</p>
              <h2 className="mt-1 text-xl font-semibold tracking-tight text-zinc-900">You may also like</h2>
            </div>
            <Link to={`/?category=${encodeURIComponent(product.category)}`} className="text-xs text-zinc-500 underline underline-offset-4 hover:text-zinc-900">
              View all {product.category}
            </Link>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      ) : null}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white px-4 py-3 sm:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] text-zinc-500">{product.name}</p>
            <PriceDisplay value={price} className="text-sm font-semibold text-zinc-900" />
          </div>
          <Button disabled={soldOut} onClick={addToBag} className="shrink-0">
            Add to bag
          </Button>
        </div>
      </div>

      <SizeGuideModal
        open={sizeGuideOpen}
        onOpenChange={setSizeGuideOpen}
        chartJson={product.sizeChartJson}
        productName={product.name}
      />
      <TryOnModal
        open={tryOnOpen}
        onOpenChange={setTryOnOpen}
        product={{ id: product.id, name: product.name }}
      />
    </div>
  );
}
