import { Link } from 'react-router';
import { ArrowUpRight, Sparkles } from 'lucide-react';
import { PriceDisplay } from '@/components/shared/price-display';
import { ProductImage } from '@/components/shared/product-image';
import { Badge } from '@/components/ui/badge';
import type { ProductSummary } from '@/types';

export function ProductCard({ product }: { product: ProductSummary }) {
  const soldOut = product.totalAvailableQty <= 0;
  const lowStock = product.totalAvailableQty > 0 && product.totalAvailableQty <= 6;

  return (
    <Link to={`/products/${product.slug}`} className="group block">
      <div className="relative overflow-hidden rounded-lg border border-zinc-200 bg-white">
        <ProductImage
          storageKey={product.thumbnailKey}
          alt={product.name}
          className="aspect-[4/5] w-full"
          imageClassName="group-hover:scale-[1.03]"
        />
        <div className="absolute left-2 top-2 flex flex-col gap-1">
          {soldOut ? <Badge variant="neutral">Sold out</Badge> : null}
          {lowStock ? <Badge variant="warning">Low stock</Badge> : null}
        </div>
        <div className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-zinc-600 opacity-0 shadow-sm transition-opacity group-hover:opacity-100">
          <ArrowUpRight className="h-3.5 w-3.5" />
        </div>
        <div className="absolute bottom-2 left-2">
          <Badge variant="neutral" className="gap-1 bg-white/90 backdrop-blur-sm">
            <Sparkles className="h-3 w-3" />
            Try-on ready
          </Badge>
        </div>
      </div>
      <div className="mt-3">
        <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-zinc-400">{product.category}</p>
        <h3 className="mt-1 line-clamp-2 text-sm font-medium leading-5 text-zinc-900">{product.name}</h3>
        <PriceDisplay value={product.minPriceVnd} className="mt-1.5 text-sm font-medium text-zinc-900" />
      </div>
      <div className="mt-2 flex items-center gap-1.5">
        {product.colors.slice(0, 5).map((color) => {
          return (
            <span
              key={color}
              title={color}
              className="h-3 w-3 rounded-full border border-zinc-300"
              style={{ backgroundColor: colorHex(color) }}
            />
          );
        })}
        {product.colors.length > 5 ? (
          <span className="text-[10px] text-zinc-400 tabular-nums">+{product.colors.length - 5}</span>
        ) : null}
        <span className="ml-auto text-[10px] text-zinc-400">{variantLabel(product)}</span>
      </div>
    </Link>
  );
}

function variantLabel(product: ProductSummary) {
  const sizes = product.sizes;
  if (!sizes.length) return '';
  return `${sizes[0]}–${sizes[sizes.length - 1]}`;
}

export function colorHex(name: string) {
  const map: Record<string, string> = {
    Black: '#171717',
    White: '#F4F4F4',
    Navy: '#1F2A44',
    Beige: '#D8C3A5',
    Sand: '#C8B08A',
    Cream: '#EDE3D2',
    Butter: '#E4CE9A',
    Grey: '#9A9A9A',
    Charcoal: '#3A3A3A',
    Indigo: '#2E3A59',
    'Light Blue': '#8FA9C4',
    Blue: '#5B9BD5',
    Rose: '#C96A72',
    Red: '#C94B45',
    Brown: '#8A7466',
    Green: '#1F6F4A',
    Pink: '#E7B7BC',
    'Stone Blue': '#6F8FAF',
    Brick: '#A94A42',
    Cornflower: '#7FA8D9',
    Tan: '#B49A7E',
    Emerald: '#2E8B57',
  };
  // Every seeded colour is mapped; unknown admin values fall back to a neutral grey rather than
  // an arbitrary tint so a swatch never silently misrepresents the garment.
  return map[name] ?? '#8A8A8A';
}
