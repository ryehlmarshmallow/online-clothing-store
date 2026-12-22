import { Link, useNavigate } from 'react-router';
import { ArrowRight, ShoppingBag, Trash2 } from 'lucide-react';
import { useCart } from '@/app/cart-provider';
import { EmptyState } from '@/components/shared/empty-state';
import { PriceDisplay } from '@/components/shared/price-display';
import { ProductImage } from '@/components/shared/product-image';
import { QuantityStepper } from '@/components/shared/quantity-stepper';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Sheet } from '@/components/ui/sheet';

export function CartDrawer() {
  const { items, isOpen, closeCart, updateQuantity, removeItem, subtotal, count } = useCart();
  const navigate = useNavigate();

  const goCheckout = () => {
    closeCart();
    navigate('/checkout');
  };

  return (
    <Sheet open={isOpen} onOpenChange={(open) => (open ? undefined : closeCart())} side="right">
      <div className="flex h-full flex-col">
        <div className="border-b border-zinc-200 px-5 py-5 pr-14">
          <h2 className="text-base font-semibold tracking-tight text-zinc-900">Shopping bag</h2>
          <p className="mt-1 text-xs text-zinc-500 tabular-nums">
            {count} {count === 1 ? 'item' : 'items'}
          </p>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 items-center justify-center px-5">
            <EmptyState
              icon={ShoppingBag}
              title="Your bag is empty"
              description="Explore the latest pieces and add a few favourites to your bag."
              action={
                <Button
                  onClick={() => {
                    closeCart();
                    navigate('/');
                  }}
                >
                  Continue shopping
                </Button>
              }
              className="border-0 bg-transparent px-0"
            />
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto">
              <ul className="divide-y divide-zinc-100">
                {items.map((item) => (
                  <li key={item.variantId} className="flex gap-3 px-5 py-4">
                    <ProductImage
                      storageKey={item.thumbnailKey}
                      alt={item.name}
                      className="h-24 w-20 shrink-0 rounded-md"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link to={`/products/${item.slug}`} onClick={closeCart} className="line-clamp-2 text-sm font-medium leading-5 text-zinc-900 hover:underline">
                            {item.name}
                          </Link>
                          <p className="mt-1 text-[11px] uppercase tracking-[0.08em] text-zinc-500">
                            {item.color} / {item.size}
                          </p>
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
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <QuantityStepper
                          value={item.quantity}
                          max={item.maxQty}
                          onChange={(quantity) => updateQuantity(item.variantId, quantity)}
                        />
                        <PriceDisplay value={item.unitPriceVnd * item.quantity} className="text-sm font-medium text-zinc-900" />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <div className="border-t border-zinc-200 px-5 py-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-zinc-500">Subtotal</span>
                <PriceDisplay value={subtotal} className="text-base font-semibold text-zinc-900" />
              </div>
              <p className="mt-1 text-[11px] leading-5 text-zinc-500">
                Free standard delivery and discounts are applied at checkout.
              </p>
              <Button className="mt-4 w-full" onClick={goCheckout}>
                Checkout
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                className="mt-2 w-full"
                onClick={() => {
                  closeCart();
                  navigate('/cart');
                }}
              >
                View bag
              </Button>
            </div>
          </>
        )}
        <Separator className="hidden" />
      </div>
    </Sheet>
  );
}
