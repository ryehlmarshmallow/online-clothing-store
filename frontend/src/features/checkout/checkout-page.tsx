import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Banknote, CreditCard, QrCode, ShoppingBag, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/app/auth-provider';
import { useCart } from '@/app/cart-provider';
import { api, ApiError } from '@/lib/api';
import { readUtm } from '@/lib/utm';
import { formatVnd } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useToast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { EmptyState } from '@/components/shared/empty-state';
import { ProductImage } from '@/components/shared/product-image';
import type { CheckoutInput, PaymentMethod } from '@/types';

const schema = z.object({
  recipientName: z.string().min(2, 'Enter the recipient name'),
  recipientPhone: z.string().regex(/^0\d{9}$/, 'Use a 10-digit phone number starting with 0'),
  shippingAddress: z.string().min(10, 'Enter a complete shipping address'),
  paymentMethod: z.enum(['COD', 'BANK_TRANSFER_QR', 'VNPAY']),
  promotionCode: z.string().max(40).optional(),
});

type CheckoutForm = z.infer<typeof schema>;

const paymentOptions: { value: PaymentMethod; title: string; description: string; icon: typeof Banknote }[] = [
  { value: 'COD', title: 'Cash on delivery', description: 'Pay the carrier when your order arrives.', icon: Banknote },
  { value: 'BANK_TRANSFER_QR', title: 'Bank transfer QR', description: 'Scan a transfer QR and confirm in the sandbox.', icon: QrCode },
  { value: 'VNPAY', title: 'VNPay sandbox', description: 'Open the sandbox payment simulator.', icon: CreditCard },
];

export function CheckoutPage() {
  const { items, subtotal, clearCart } = useCart();
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [promotionCode, setPromotionCode] = useState('');

  const form = useForm<CheckoutForm>({
    resolver: zodResolver(schema),
    defaultValues: {
      recipientName: user?.fullName ?? '',
      recipientPhone: user?.phone ?? '',
      shippingAddress: '',
      paymentMethod: 'COD',
      promotionCode: '',
    },
  });

  useEffect(() => {
    if (user) {
      form.setValue('recipientName', user.fullName);
      form.setValue('recipientPhone', user.phone);
    }
  }, [user, form]);

  const paymentMethod = form.watch('paymentMethod');

  const promotionsQuery = useQuery({ queryKey: ['promotions', 'active'], queryFn: api.promotions.active });
  const activePromotion = useMemo(
    () => promotionsQuery.data?.find((promotion) => promotion.code.toUpperCase() === promotionCode.trim().toUpperCase()),
    [promotionsQuery.data, promotionCode],
  );
  const estimatedDiscount = activePromotion ? Math.floor(subtotal * activePromotion.discountPercent / 100) : 0;
  const estimatedTotal = Math.max(0, subtotal - estimatedDiscount);

  const mutation = useMutation({
    mutationFn: (values: CheckoutForm) => {
      const payload: CheckoutInput = {
        items: items.map((item) => ({ variantId: item.variantId, quantity: item.quantity })),
        recipientName: values.recipientName,
        recipientPhone: values.recipientPhone,
        shippingAddress: values.shippingAddress,
        paymentMethod: values.paymentMethod,
        promotionCode: values.promotionCode?.trim() || undefined,
        utmSource: readUtm().source,
        utmCampaign: readUtm().campaign,
      };
      return api.orders.checkout(payload);
    },
    onSuccess: (result) => {
      clearCart();
      if (result.payment?.paymentUrl) {
        const url = result.payment.paymentUrl;
        if (url.startsWith('http')) {
          window.location.assign(url);
        } else {
          navigate(url);
        }
        return;
      }
      navigate(`/orders/confirmation/${result.order.orderCode}`, { state: { order: result.order } });
    },
    onError: (error: unknown) => {
      const message = error instanceof ApiError ? error.message : 'The order could not be created. Please try again.';
      toast({ title: 'Checkout could not be completed', description: message, variant: 'error' });
    },
  });

  if (items.length === 0) {
    return (
      <div className="container-page py-16">
        <EmptyState
          icon={ShoppingBag}
          title="Your bag is empty"
          description="Add a piece before checking out. Your bag is preserved on this device."
          action={<Button onClick={() => navigate('/')}>Browse the collection</Button>}
        />
      </div>
    );
  }

  return (
    <div className="container-page py-10">
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => navigate('/cart')} className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-900">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to bag
        </button>
      </div>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-500">Secure checkout</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">Complete your order</h1>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
          <ShieldCheck className="h-3.5 w-3.5" />
          Server-side price and stock validation
        </div>
      </div>

      <form
        className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]"
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
        noValidate
      >
        <div className="space-y-6">
          <section className="rounded-lg border border-zinc-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-zinc-900">Contact and delivery</h2>
            <p className="mt-1 text-xs text-zinc-500">Guest checkout is available. You can track the order with your code and phone.</p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label htmlFor="recipientName">Recipient name</Label>
                <Input id="recipientName" className="mt-2" placeholder="Full name" {...form.register('recipientName')} />
                {form.formState.errors.recipientName ? <p className="mt-1 text-xs text-red-600">{form.formState.errors.recipientName.message}</p> : null}
              </div>
              <div>
                <Label htmlFor="recipientPhone">Phone number</Label>
                <Input id="recipientPhone" className="mt-2" inputMode="tel" placeholder="0901234567" {...form.register('recipientPhone')} />
                {form.formState.errors.recipientPhone ? <p className="mt-1 text-xs text-red-600">{form.formState.errors.recipientPhone.message}</p> : null}
              </div>
              <div>
                <Label htmlFor="promotionCode">Promotion code</Label>
                <Input
                  id="promotionCode"
                  className="mt-2 uppercase placeholder:normal-case"
                  placeholder="Optional"
                  value={promotionCode}
                  onChange={(event) => {
                    setPromotionCode(event.target.value);
                    form.setValue('promotionCode', event.target.value);
                  }}
                />
                {activePromotion ? (
                  <p className="mt-1 text-xs text-emerald-700">WELCOME10-style promotion applied: {activePromotion.discountPercent}% off.</p>
                ) : promotionCode ? (
                  <p className="mt-1 text-xs text-zinc-400">The code will be validated when the order is placed.</p>
                ) : null}
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="shippingAddress">Shipping address</Label>
                <Input id="shippingAddress" className="mt-2" placeholder="Street, ward, district, city" {...form.register('shippingAddress')} />
                {form.formState.errors.shippingAddress ? <p className="mt-1 text-xs text-red-600">{form.formState.errors.shippingAddress.message}</p> : null}
              </div>
            </div>
          </section>

          <section className="rounded-lg border border-zinc-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-zinc-900">Payment method</h2>
            <div className="mt-4 space-y-2">
              {paymentOptions.map((option) => (
                <label
                  key={option.value}
                  className={cn(
                    'flex cursor-pointer items-start gap-3 rounded-md border p-3.5 transition-colors',
                    paymentMethod === option.value ? 'border-zinc-900 bg-zinc-50' : 'border-zinc-200 hover:border-zinc-300',
                  )}
                >
                  <input
                    type="radio"
                    value={option.value}
                    className="mt-1 h-4 w-4 accent-zinc-900"
                    {...form.register('paymentMethod')}
                  />
                  <option.icon className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500" />
                  <span>
                    <span className="block text-sm font-medium text-zinc-900">{option.title}</span>
                    <span className="mt-0.5 block text-xs text-zinc-500">{option.description}</span>
                  </span>
                </label>
              ))}
            </div>
            {paymentMethod !== 'COD' ? (
              <p className="mt-3 rounded-md bg-zinc-50 p-3 text-[11px] leading-5 text-zinc-500">
                After placing the order you will be taken to the sandbox simulator. Success, failure, and duplicate
                callbacks are safe to test there.
              </p>
            ) : null}
          </section>
        </div>

        <aside>
          <div className="sticky top-24 space-y-4">
            <section className="rounded-lg border border-zinc-200 bg-white p-5">
              <h2 className="text-sm font-semibold text-zinc-900">Order summary</h2>
              <ul className="mt-4 space-y-3">
                {items.map((item) => (
                  <li key={item.variantId} className="flex gap-3">
                    <ProductImage storageKey={item.thumbnailKey} alt={item.name} className="h-16 w-12 shrink-0 rounded" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-zinc-900">{item.name}</p>
                      <p className="mt-0.5 text-[10px] uppercase tracking-[0.08em] text-zinc-500">{item.color} / {item.size} · Qty {item.quantity}</p>
                    </div>
                    <span className="shrink-0 text-xs text-zinc-700 tabular-nums">{formatVnd(item.unitPriceVnd * item.quantity)}</span>
                  </li>
                ))}
              </ul>
              <Separator className="my-4" />
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between"><dt className="text-zinc-500">Subtotal</dt><dd className="text-zinc-800 tabular-nums">{formatVnd(subtotal)}</dd></div>
                <div className="flex justify-between"><dt className="text-zinc-500">Shipping</dt><dd className="text-zinc-800">Free</dd></div>
                {estimatedDiscount > 0 ? (
                  <div className="flex justify-between"><dt className="text-zinc-500">Promotion</dt><dd className="text-emerald-700 tabular-nums">−{formatVnd(estimatedDiscount)}</dd></div>
                ) : null}
              </dl>
              <Separator className="my-4" />
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-medium text-zinc-900">Estimated total</span>
                <span className="text-lg font-semibold text-zinc-900 tabular-nums">{formatVnd(estimatedTotal)}</span>
              </div>
              <p className="mt-2 text-[10px] leading-4 text-zinc-400">
                VIP tier discounts and the final amount are calculated on the server. Stock is reserved atomically.
              </p>
              <Button type="submit" className="mt-4 w-full" loading={mutation.isPending}>
                Place order
                <ArrowRight className="h-4 w-4" />
              </Button>
              <p className="mt-3 text-center text-[10px] leading-5 text-zinc-400">
                By placing an order you agree to our return and privacy policies.
              </p>
            </section>
          </div>
        </aside>
      </form>
    </div>
  );
}
