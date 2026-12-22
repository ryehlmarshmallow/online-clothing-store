import { Link, useNavigate } from 'react-router';
import { ArrowRight, ShoppingBag, Trash2 } from 'lucide-react';
import { useCart } from '@/app/cart-provider';
import { PriceDisplay } from '@/components/shared/price-display';
import { ProductImage } from '@/components/shared/product-image';
import { QuantityStepper } from '@/components/shared/quantity-stepper';
import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';

export function CartPage() {
  const { items, subtotal, updateQuantity, removeItem, count } = useCart();
  const navigate = useNavigate();

  if (items.length === 0) {
    return (
      <div className="container-page py-16">
        <EmptyState
          icon={ShoppingBag}
          title="Your bag is empty"
          description="Add a piece from the collection and it will appear here. Your guest bag is saved on this device."
          action={<Button onClick={() => navigate('/')}>Continue shopping</Button>}
        />
      </div>
    );
  }

  return (
    <div className="container-page py-10 lg:py-14">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-500">Shopping bag</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">Your selection</h1>
        </div>
        <p className="text-xs text-zinc-500 tabular-nums">{count} items</p>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white">
          <ul className="divide-y divide-zinc-100">
            {items.map((item) => (
              <li key={item.variantId} className="flex gap-4 p-4 sm:p-5">
                <ProductImage storageKey={item.thumbnailKey} alt={item.name} className="h-32 w-24 shrink-0 rounded-md sm:h-36 sm:w-28" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link to={`/products/${item.slug}`} className="text-sm font-medium leading-5 text-zinc-900 hover:underline">
                        {item.name}
                      </Link>
                      <p className="mt-1 text-[11px] uppercase tracking-[0.08em] text-zinc-500">
                        {item.color} / {item.size}
                      </p>
                      <p className="mt-1 text-[11px] text-zinc-400">In stock · ships in 24 hours</p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${item.name}`}
                      onClick={() => removeItem(item.variantId)}
                      className="text-zinc-400 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mt-auto flex items-end justify-between gap-3 pt-4">
                    <QuantityStepper
                      value={item.quantity}
                      max={item.maxQty}
                      onChange={(quantity) => updateQuantity(item.variantId, quantity)}
                    />
                    <div className="text-right">
                      <PriceDisplay value={item.unitPriceVnd * item.quantity} className="text-sm font-semibold text-zinc-900" />
                      {item.quantity > 1 ? (
                        <p className="mt-0.5 text-[10px] text-zinc-400 tabular-nums">{item.quantity} × {new Intl.NumberFormat('vi-VN').format(item.unitPriceVnd)} đ</p>
                      ) : null}
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <div className="border-t border-zinc-100 p-4">
            <Link to="/" className="inline-flex items-center gap-1 text-xs text-zinc-500 underline underline-offset-4 hover:text-zinc-900">
              Continue shopping
            </Link>
          </div>
        </div>

        <aside>
          <div className="sticky top-24 rounded-lg border border-zinc-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-zinc-900">Order summary</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between"><dt className="text-zinc-500">Subtotal</dt><dd><PriceDisplay value={subtotal} className="font-medium text-zinc-900" /></dd></div>
              <div className="flex justify-between"><dt className="text-zinc-500">Shipping</dt><dd className="text-zinc-700">Free</dd></div>
              <div className="flex justify-between"><dt className="text-zinc-500">Discount</dt><dd className="text-zinc-500">Applied at checkout</dd></div>
            </dl>
            <Separator className="my-4" />
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-medium text-zinc-900">Estimated total</span>
              <PriceDisplay value={subtotal} className="text-lg font-semibold text-zinc-900" />
            </div>
            <Button className="mt-5 w-full" onClick={() => navigate('/checkout')}>
              Checkout
              <ArrowRight className="h-4 w-4" />
            </Button>
            <p className="mt-3 text-[11px] leading-5 text-zinc-500">
              Prices and stock are revalidated on the server before the order is created. Guest checkout is available.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
