import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowRight, CheckCircle2, Copy, CreditCard, Loader2, RotateCcw, ShieldCheck, XCircle } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { BRAND } from '@/lib/brand';
import { formatVnd } from '@/lib/format';
import { useToast } from '@/components/ui/toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingState } from '@/components/shared/loading-state';
import { StatusBadge } from '@/components/shared/status-badge';
import type { MockPaymentResult } from '@/types';

export function MockPaymentPage() {
  const { txnId = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [lastResult, setLastResult] = useState<MockPaymentResult | null>(null);

  const infoQuery = useQuery({
    queryKey: ['mock-payment', txnId],
    queryFn: () => api.mockPayment.info(txnId),
    enabled: Boolean(txnId),
  });

  const confirmMutation = useMutation({
    mutationFn: (success: boolean) =>
      api.mockPayment.confirm({
        idempotencyKey: infoQuery.data?.idempotencyKey ?? '',
        success,
        note: success ? 'Simulated success from sandbox page' : 'Simulated failure from sandbox page',
      }),
    onSuccess: (result) => {
      setLastResult(result);
      void infoQuery.refetch();
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      void queryClient.invalidateQueries({ queryKey: ['credits'] });
      toast({
        title: result.duplicate ? 'Duplicate callback ignored' : 'Callback processed',
        description: result.message,
        variant: result.duplicate ? 'info' : 'success',
      });
    },
    onError: (error: unknown) => {
      toast({
        title: 'Callback failed',
        description: error instanceof ApiError ? error.message : 'The simulator could not reach the payment webhook.',
        variant: 'error',
      });
    },
  });

  if (infoQuery.isLoading) {
    return <LoadingState label="Loading payment session" className="py-32" />;
  }
  if (infoQuery.isError || !infoQuery.data) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20">
        <ErrorState
          title="Payment session not found"
          description="The link is invalid or the transaction has expired."
          onRetry={() => infoQuery.refetch()}
        />
        <div className="mt-6 text-center">
          <Link to="/" className="text-sm text-zinc-600 underline underline-offset-4">Back to storefront</Link>
        </div>
      </div>
    );
  }

  const info = infoQuery.data;
  const success = info.status === 'SUCCESS';
  const failed = info.status === 'FAILED';

  return (
    <div className="min-h-screen bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4">
          <Link to="/" className="text-sm font-semibold tracking-[0.22em] text-zinc-900">{BRAND.wordmark}</Link>
          <Badge variant="neutral" className="gap-1"><ShieldCheck className="h-3 w-3" />Sandbox</Badge>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-500">Payment simulator</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900">Sandbox payment</h1>
            <p className="mt-1 text-sm text-zinc-500">Demo gateway with real idempotency behaviour.</p>
          </div>
          <StatusBadge status={info.status} />
        </div>

        <Card className="mt-6 overflow-hidden">
          <div className="border-b border-zinc-200 bg-zinc-900 px-5 py-6 text-zinc-50">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs text-zinc-300">
                <CreditCard className="h-4 w-4" />
                {info.provider === 'vnpay' ? 'VNPay sandbox' : info.provider === 'bank-transfer' ? 'Bank transfer QR' : 'Mock gateway'}
              </div>
              <span className="text-[10px] uppercase tracking-[0.14em] text-zinc-400">Demo only</span>
            </div>
            <p className="mt-6 text-[11px] uppercase tracking-[0.14em] text-zinc-400">Amount due</p>
            <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">{formatVnd(info.amountVnd)}</p>
            <p className="mt-2 text-xs text-zinc-400">
              {info.targetType === 'ORDER' ? 'Order' : 'Credit offer'} {info.targetReference}
            </p>
          </div>
          <div className="grid gap-5 p-5 sm:grid-cols-2">
            <div>
              <p className="text-[10px] uppercase tracking-[0.14em] text-zinc-400">Transaction</p>
              <p className="mt-1 break-all font-mono text-xs text-zinc-700">{info.transactionId}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.14em] text-zinc-400">Idempotency key</p>
              <p className="mt-1 break-all font-mono text-xs text-zinc-700">{info.idempotencyKey}</p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-[10px] uppercase tracking-[0.14em] text-zinc-400">Status</p>
              <div className="mt-1 flex items-center gap-2">
                {success ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : failed ? <XCircle className="h-4 w-4 text-red-600" /> : <Loader2 className="h-4 w-4 text-amber-600" />}
                <span className="text-sm text-zinc-700">
                  {success ? 'Payment confirmed' : failed ? 'Payment failed' : 'Awaiting a simulated callback'}
                </span>
              </div>
            </div>
          </div>
        </Card>

        {lastResult ? (
          <div className={`mt-4 rounded-lg border p-4 ${lastResult.duplicate ? 'border-amber-200 bg-amber-50' : 'border-emerald-200 bg-emerald-50'}`}>
            <div className="flex items-start gap-3">
              {lastResult.duplicate ? <Copy className="mt-0.5 h-4 w-4 text-amber-700" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-700" />}
              <div>
                <p className={`text-sm font-medium ${lastResult.duplicate ? 'text-amber-900' : 'text-emerald-900'}`}>
                  {lastResult.duplicate ? 'Duplicate callback safely ignored' : 'Callback accepted'}
                </p>
                <p className={`mt-1 text-xs leading-5 ${lastResult.duplicate ? 'text-amber-800' : 'text-emerald-800'}`}>{lastResult.message}</p>
                <p className="mt-1 text-[10px] uppercase tracking-widest opacity-70">Transaction status: {lastResult.status}</p>
              </div>
            </div>
          </div>
        ) : null}

        {info.provider === 'bank-transfer' ? (
          <div className="mt-4 rounded-lg border border-zinc-200 bg-white p-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">Bank transfer instructions</p>
            <div className="mt-3 grid gap-3 text-xs sm:grid-cols-3">
              <div><p className="text-zinc-400">Bank</p><p className="mt-1 font-medium text-zinc-900">{BRAND.bankName}</p></div>
              <div><p className="text-zinc-400">Account number</p><p className="mt-1 font-mono font-medium text-zinc-900">{BRAND.bankAccountNumber}</p></div>
              <div><p className="text-zinc-400">Account holder</p><p className="mt-1 font-medium text-zinc-900">{BRAND.bankAccountHolder}</p></div>
              <div className="sm:col-span-3"><p className="text-zinc-400">Transfer reference</p><p className="mt-1 font-mono text-zinc-900">{info.targetReference}</p></div>
            </div>
            <p className="mt-3 text-[10px] leading-5 text-zinc-400">
              This is a sandbox demo. The transfer instruction is illustrative; use the success button below to simulate the bank callback.
            </p>
          </div>
        ) : null}

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <Button
            className="h-auto flex-col items-start gap-1 p-4 text-left"
            disabled={success || confirmMutation.isPending}
            onClick={() => confirmMutation.mutate(true)}
          >
            <CheckCircle2 className="h-4 w-4" />
            <span className="text-sm font-medium">Simulate payment success</span>
            <span className="text-[10px] font-normal opacity-70">Signs the order or grants credits</span>
          </Button>
          <Button
            variant="outline"
            className="h-auto flex-col items-start gap-1 p-4 text-left"
            disabled={success || failed || confirmMutation.isPending}
            onClick={() => confirmMutation.mutate(false)}
          >
            <XCircle className="h-4 w-4" />
            <span className="text-sm font-medium">Simulate payment failure</span>
            <span className="text-[10px] font-normal text-zinc-500">Closes this transaction without grants</span>
          </Button>
          <Button
            variant="outline"
            className="h-auto flex-col items-start gap-1 p-4 text-left"
            disabled={!success || confirmMutation.isPending}
            onClick={() => confirmMutation.mutate(true)}
          >
            <RotateCcw className="h-4 w-4" />
            <span className="text-sm font-medium">Send duplicate callback</span>
            <span className="text-[10px] font-normal text-zinc-500">Proves the webhook is idempotent</span>
          </Button>
        </div>

        <Separator className="my-6" />
        <div className="flex flex-col items-start justify-between gap-3 rounded-lg border border-zinc-200 bg-white p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 text-zinc-400" />
            <p className="text-[11px] leading-5 text-zinc-500">
              This page is for evaluation. No real money moves. Duplicate callbacks are locked with a pessimistic database
              write and ignored after the first terminal state.
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            {success && info.targetType === 'ORDER' ? (
              <Button size="sm" onClick={() => navigate(`/orders/confirmation/${info.targetReference}?paid=1`)}>
                View order
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : success ? (
              <Button size="sm" onClick={() => navigate('/credits')}>
                View credits
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button size="sm" variant="outline" onClick={() => navigate('/')}>Return to store</Button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
