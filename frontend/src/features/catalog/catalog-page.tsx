import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Check, PackageCheck, RotateCcw, ShieldCheck, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { api } from '@/lib/api';
import { captureUtm } from '@/lib/utm';
import { cn } from '@/lib/utils';
import { formatNumber } from '@/lib/format';
import { ProductCard } from '@/features/catalog/product-card';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { Pagination } from '@/components/shared/pagination';
import { ProductImage } from '@/components/shared/product-image';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';

const categories = ['Tops', 'Bottoms', 'Outerwear', 'Dresses'];
const sizes = ['S', 'M', 'L', 'XL'];
// Mirrors every colour name seeded by DataSeeder.java so each filter chip maps to a real swatch.
const colours = [
  { name: 'Black', hex: '#171717' },
  { name: 'White', hex: '#F4F4F4' },
  { name: 'Navy', hex: '#1F2A44' },
  { name: 'Pink', hex: '#E7B7BC' },
  { name: 'Stone Blue', hex: '#6F8FAF' },
  { name: 'Brick', hex: '#A94A42' },
  { name: 'Cornflower', hex: '#7FA8D9' },
  { name: 'Tan', hex: '#B49A7E' },
  { name: 'Emerald', hex: '#2E8B57' },
  { name: 'Beige', hex: '#D8C3A5' },
  { name: 'Sand', hex: '#C8B08A' },
  { name: 'Cream', hex: '#EDE3D2' },
  { name: 'Butter', hex: '#E4CE9A' },
  { name: 'Grey', hex: '#9A9A9A' },
  { name: 'Charcoal', hex: '#3A3A3A' },
  { name: 'Indigo', hex: '#2E3A59' },
  { name: 'Light Blue', hex: '#8FA9C4' },
  { name: 'Blue', hex: '#5B9BD5' },
  { name: 'Rose', hex: '#C96A72' },
  { name: 'Red', hex: '#C94B45' },
  { name: 'Brown', hex: '#8A7466' },
  { name: 'Green', hex: '#1F6F4A' },
];
const priceRanges = [
  { label: 'All prices', min: undefined, max: undefined },
  { label: 'Under 300.000 đ', min: undefined, max: 300000 },
  { label: '300.000 – 500.000 đ', min: 300000, max: 500000 },
  { label: '500.000 – 700.000 đ', min: 500000, max: 700000 },
  { label: 'Above 700.000 đ', min: 700000, max: undefined },
];

export function CatalogPage() {
  const [params, setParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    captureUtm(window.location.search);
  }, []);

  const q = params.get('q') ?? '';
  const category = params.get('category') ?? '';
  const size = params.get('size') ?? '';
  const color = params.get('color') ?? '';
  const sort = params.get('sort') ?? 'featured';
  const page = Number(params.get('page') ?? '0') || 0;
  const minPrice = params.get('minPrice') ? Number(params.get('minPrice')) : undefined;
  const maxPrice = params.get('maxPrice') ? Number(params.get('maxPrice')) : undefined;

  const productsQuery = useQuery({
    queryKey: ['products', { q, category, size, color, sort, page, minPrice, maxPrice }],
    queryFn: () => api.products.list({ q, category, size, color, sort, page, pageSize: 12, minPrice, maxPrice }),
  });

  const heroProduct = productsQuery.data?.content[0];

  const activeFilterCount = [q, category, size, color, minPrice, maxPrice].filter(Boolean).length;

  const update = (key: string, value: string | undefined) => {
    const next = new URLSearchParams(params);
    if (value === undefined || value === '') next.delete(key);
    else next.set(key, value);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: false });
  };

  const setPriceRange = (index: number) => {
    const range = priceRanges[index];
    const next = new URLSearchParams(params);
    next.delete('minPrice');
    next.delete('maxPrice');
    next.delete('page');
    if (range.min !== undefined) next.set('minPrice', String(range.min));
    if (range.max !== undefined) next.set('maxPrice', String(range.max));
    setParams(next);
  };

  const clearFilters = () => {
    const next = new URLSearchParams();
    if (sort !== 'featured') next.set('sort', sort);
    setParams(next);
  };

  const priceIndex = priceRanges.findIndex((range) => range.min === minPrice && range.max === maxPrice);

  const filters = (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-900">Category</p>
        <div className="mt-3 space-y-1">
          <button
            type="button"
            onClick={() => update('category', '')}
            className={cn('flex w-full items-center justify-between rounded-md px-2 py-1.5 text-sm', !category ? 'bg-zinc-100 font-medium text-zinc-900' : 'text-zinc-500 hover:text-zinc-900')}
          >
            All categories
            {!category ? <Check className="h-3.5 w-3.5" /> : null}
          </button>
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => update('category', item)}
              className={cn('flex w-full items-center justify-between rounded-md px-2 py-1.5 text-sm', category === item ? 'bg-zinc-100 font-medium text-zinc-900' : 'text-zinc-500 hover:text-zinc-900')}
            >
              {item}
              {category === item ? <Check className="h-3.5 w-3.5" /> : null}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-900">Size</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {sizes.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => update('size', size === item ? '' : item)}
              className={cn(
                'h-9 min-w-10 rounded-md border px-3 text-xs font-medium transition-colors',
                size === item ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400',
              )}
            >
              {item}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-900">Colour</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {colours.map((item) => (
            <button
              key={item.name}
              type="button"
              onClick={() => update('color', color === item.name ? '' : item.name)}
              className={cn(
                'flex items-center gap-2 rounded-md border px-2.5 py-2 text-xs',
                color === item.name ? 'border-zinc-900 bg-zinc-50 text-zinc-900' : 'border-zinc-200 text-zinc-600 hover:border-zinc-400',
              )}
            >
              <span className="h-3 w-3 rounded-full border border-zinc-300" style={{ backgroundColor: item.hex }} />
              {item.name}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-900">Price</p>
        <div className="mt-3 space-y-1">
          {priceRanges.map((range, index) => (
            <button
              key={range.label}
              type="button"
              onClick={() => setPriceRange(index)}
              className={cn('flex w-full items-center justify-between rounded-md px-2 py-1.5 text-sm', priceIndex === index ? 'bg-zinc-100 font-medium text-zinc-900' : 'text-zinc-500 hover:text-zinc-900')}
            >
              {range.label}
              {priceIndex === index ? <Check className="h-3.5 w-3.5" /> : null}
            </button>
          ))}
        </div>
      </div>
      {activeFilterCount > 0 ? (
        <Button variant="outline" size="sm" className="w-full" onClick={clearFilters}>
          <X className="h-4 w-4" />
          Clear filters
        </Button>
      ) : null}
    </div>
  );

  return (
    <div>
      <section className="border-b border-zinc-200 bg-white">
        <div className="container-page grid items-stretch gap-0 py-0 lg:grid-cols-2">
          <div className="flex flex-col justify-center py-12 pr-4 sm:py-16 lg:py-20">
            <Badge variant="neutral" className="w-fit">Autumn / Winter 2026</Badge>
            <h1 className="mt-5 max-w-xl text-4xl font-semibold leading-[1.05] tracking-[-0.03em] text-zinc-900 sm:text-5xl">
              Essentials, considered.
            </h1>
            <p className="mt-5 max-w-md text-sm leading-7 text-zinc-500">
              A tightly edited wardrobe of cotton, linen, and wool pieces. Made for repeat wear, honest pricing,
              and a virtual fitting room before you commit.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Button onClick={() => document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' })}>
                Shop the collection
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Link to="/credits" className="inline-flex h-10 items-center gap-2 rounded-md border border-zinc-200 px-4 text-sm text-zinc-700 hover:border-zinc-400">
                <Sparkles className="h-4 w-4" />
                Try-on credits
              </Link>
            </div>
            <div className="mt-10 flex flex-wrap gap-x-8 gap-y-3 border-t border-zinc-100 pt-5">
              <p className="text-xs text-zinc-500">Curated wardrobe essentials</p>
              <p className="text-xs text-zinc-500"><span className="font-medium text-zinc-900">4</span> sizes per style</p>
              <p className="text-xs text-zinc-500"><span className="font-medium text-zinc-900">2</span> year fabric guarantee</p>
            </div>
          </div>
          <div className="relative hidden min-h-105 overflow-hidden border-l border-zinc-100 lg:block">
            {productsQuery.isLoading ? (
              <Skeleton className="h-full w-full" />
            ) : heroProduct ? (
              <>
                <ProductImage storageKey={heroProduct.thumbnailKey} alt={heroProduct.name} className="h-full w-full" />
                <div className="absolute bottom-4 left-4 rounded-md border border-zinc-200 bg-white/95 px-3 py-2 backdrop-blur">
                  <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-zinc-500">Featured piece</p>
                  <p className="mt-0.5 text-sm font-medium text-zinc-900">{heroProduct.name}</p>
                </div>
              </>
            ) : (
              <div className="h-full w-full bg-zinc-100" />
            )}
          </div>
        </div>
      </section>

      <section className="border-b border-zinc-200 bg-white">
        <div className="container-page grid gap-4 py-5 sm:grid-cols-3">
          {[
            { icon: PackageCheck, title: 'Complimentary standard delivery', text: 'Nationwide dispatch within 24 hours' },
            { icon: RotateCcw, title: '7-day returns', text: 'Quality inspection, refund or exchange' },
            { icon: ShieldCheck, title: 'Private try-on', text: 'Portraits encrypted and auto-deleted' },
          ].map((item) => (
            <div key={item.title} className="flex items-center gap-3">
              <item.icon className="h-5 w-5 shrink-0 text-zinc-500" strokeWidth={1.6} />
              <div>
                <p className="text-xs font-medium text-zinc-900">{item.title}</p>
                <p className="text-[11px] text-zinc-500">{item.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="collection" className="container-page py-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-500">The collection</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900">
              {category || 'All pieces'}
              {q ? <span className="text-zinc-400"> · “{q}”</span> : null}
            </h2>
            <p className="mt-1 text-sm text-zinc-500 tabular-nums">
              {productsQuery.isLoading ? 'Loading pieces' : `${formatNumber(productsQuery.data?.totalElements ?? 0)} pieces`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="lg:hidden" onClick={() => setFiltersOpen((open) => !open)}>
              <SlidersHorizontal className="h-4 w-4" />
              Filters
              {activeFilterCount ? <span className="ml-1 rounded-full bg-zinc-900 px-1.5 text-[10px] text-white">{activeFilterCount}</span> : null}
            </Button>
            <Select value={sort} onChange={(event) => update('sort', event.target.value)} className="h-9 w-40 text-xs" aria-label="Sort products">
              <option value="featured">Featured</option>
              <option value="newest">Newest</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
              <option value="name_asc">Name: A–Z</option>
            </Select>
          </div>
        </div>

        {filtersOpen ? (
          <div className="mt-5 rounded-lg border border-zinc-200 bg-white p-5 lg:hidden">{filters}</div>
        ) : null}

        <div className="mt-8 grid gap-8 lg:grid-cols-[210px_1fr]">
          <aside className="hidden lg:block">
            <div className="sticky top-24">{filters}</div>
          </aside>
          <div>
            {productsQuery.isError ? (
              <ErrorState
                title="The collection could not load"
                description="Check the API connection and try again."
                onRetry={() => productsQuery.refetch()}
              />
            ) : productsQuery.isLoading ? (
              <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 8 }).map((_, index) => (
                  <div key={index}>
                    <Skeleton className="aspect-[4/5] w-full rounded-lg" />
                    <Skeleton className="mt-3 h-3 w-2/3" />
                    <Skeleton className="mt-2 h-3 w-1/3" />
                  </div>
                ))}
              </div>
            ) : productsQuery.data && productsQuery.data.content.length > 0 ? (
              <>
                <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 xl:grid-cols-4">
                  {productsQuery.data.content.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>
                <div className="mt-10">
                  <Pagination
                    page={productsQuery.data.page}
                    totalPages={productsQuery.data.totalPages}
                    totalElements={productsQuery.data.totalElements}
                    onPageChange={(next) => update('page', String(next))}
                  />
                </div>
              </>
            ) : (
              <EmptyState
                icon={SlidersHorizontal}
                title="No pieces match those filters"
                description="Try another size, colour, or clear the filters to see the full collection."
                action={<Button variant="outline" onClick={clearFilters}>Clear filters</Button>}
              />
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
