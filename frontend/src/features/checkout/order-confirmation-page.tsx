import { Link, useLocation, useParams } from 'react-router';
import { ArrowRight, CheckCircle2, ClipboardList, PackageSearch } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { formatVnd } from '@/lib/format';
import type { Order } from '@/types';

export function OrderConfirmationPage() {
  const { orderCode = '' } = useParams();
  const location = useLocation();
  const order = (location.state as { order?: Order } | null)?.order;
  const paid = new URLSearchParams(location.search).get('paid') === '1' || order?.paymentStatus === 'PAID';

  return (
    <div className="container-page py-14">
      <div className="mx-auto max-w-2xl">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50">
            <CheckCircle2 className="h-6 w-6 text-emerald-700" />
          </div>
          <h1 className="mt-5 text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">Order received</h1>
          <p className="mt-2 max-w-md text-sm leading-6 text-zinc-500">
            {paid
              ? 'Payment is confirmed. Our team will prepare your order within one working day.'
              : 'Your order is created and stock is reserved. Complete payment if required, then our team will prepare it.'}
          </p>
          <div className="mt-4 rounded-md border border-zinc-200 bg-white px-4 py-2 font-mono text-sm text-zinc-700">
            {orderCode}
          </div>
        </div>

        {order ? (
          <Card className="mt-8">
            <div className="p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-900">Order summary</h2>
                <span className="text-xs text-zinc-500">{order.items.length} items</span>
              </div>
              <ul className="mt-4 space-y-2">
                {order.items.map((item) => (
                  <li key={item.id} className="flex justify-between gap-3 text-xs">
                    <span className="text-zinc-600">{item.productName} · {item.color} / {item.size} × {item.quantity}</span>
                    <span className="shrink-0 text-zinc-800 tabular-nums">{formatVnd(item.lineTotalVnd)}</span>
                  </li>
                ))}
              </ul>
              <Separator className="my-4" />
              <div className="flex items-center justify-between text-sm">
                <span className="text-zinc-500">Total</span>
                <span className="font-semibold text-zinc-900 tabular-nums">{formatVnd(order.totalVnd)}</span>
              </div>
              <p className="mt-3 text-[11px] leading-5 text-zinc-500">
                Delivery to {order.recipientName} · {order.shippingAddress}
              </p>
            </div>
          </Card>
        ) : null}

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Link
            to={`/track?orderCode=${encodeURIComponent(orderCode)}`}
            className={buttonVariants({ variant: 'outline', className: 'w-full' })}
          >
            <PackageSearch className="h-4 w-4" />
            Track this order
          </Link>
          <Link to="/" className={buttonVariants({ className: 'w-full' })}>
            Continue shopping
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="mt-5 flex items-center justify-center gap-2 text-[11px] text-zinc-400">
          <ClipboardList className="h-3.5 w-3.5" />
          Keep the order code and phone number for public tracking.
        </div>
      </div>
    </div>
  );
}
