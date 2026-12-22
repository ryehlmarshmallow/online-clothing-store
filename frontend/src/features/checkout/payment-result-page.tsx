import { Link, useSearchParams } from 'react-router';
import { CheckCircle2, XCircle } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

export function PaymentResultPage() {
  const [params] = useSearchParams();
  const responseCode = params.get('vnp_ResponseCode');
  const transactionStatus = params.get('vnp_TransactionStatus');
  const reference = params.get('vnp_TxnRef') ?? params.get('orderCode') ?? 'Unknown transaction';
  const success = responseCode === '00' && (transactionStatus === null || transactionStatus === '00');

  return (
    <div className="container-page py-16">
      <div className="mx-auto max-w-xl">
        <div className="flex flex-col items-center text-center">
          <div className={`flex h-14 w-14 items-center justify-center rounded-full border ${success ? 'border-emerald-200 bg-emerald-50' : 'border-red-200 bg-red-50'}`}>
            {success ? <CheckCircle2 className="h-6 w-6 text-emerald-700" /> : <XCircle className="h-6 w-6 text-red-600" />}
          </div>
          <p className="mt-5 text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-500">Payment result</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900">
            {success ? 'Payment confirmed' : 'Payment not completed'}
          </h1>
          <p className="mt-2 max-w-md text-sm leading-6 text-zinc-500">
            {success
              ? 'The gateway returned a successful result. Your order or credit pack will be updated by the server-side callback.'
              : 'The gateway reported an unsuccessful result. No credit pack is granted and no order is confirmed by this return.'}
          </p>
        </div>

        <Card className="mt-8 p-5">
          <dl className="space-y-3 text-xs">
            <div className="flex items-center justify-between gap-3 border-b border-zinc-100 pb-3">
              <dt className="text-zinc-500">Gateway reference</dt>
              <dd className="break-all text-right font-mono text-zinc-800">{reference}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 border-b border-zinc-100 pb-3">
              <dt className="text-zinc-500">Response code</dt>
              <dd className="font-mono text-zinc-800">{responseCode ?? 'Not provided'}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-zinc-500">Transaction status</dt>
              <dd className="font-mono text-zinc-800">{transactionStatus ?? 'Not provided'}</dd>
            </div>
          </dl>
        </Card>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Link to="/track" className={buttonVariants({ variant: 'outline', className: 'w-full' })}>
            Track an order
          </Link>
          <Link to="/" className={buttonVariants({ className: 'w-full' })}>
            Return to store
          </Link>
        </div>
      </div>
    </div>
  );
}
