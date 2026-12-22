import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, ShieldCheck, Trash2 } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { useToast } from '@/components/ui/toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingState } from '@/components/shared/loading-state';

export function PrivacyTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [accepted, setAccepted] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);

  const consentQuery = useQuery({ queryKey: ['privacy', 'consent'], queryFn: api.privacy.consent });

  const giveMutation = useMutation({
    mutationFn: () => api.privacy.giveConsent({ policyVersion: 'v1.0', disclaimerAccepted: true }),
    onSuccess: (consent) => {
      queryClient.setQueryData(['privacy', 'consent'], consent);
      setAccepted(false);
      toast({ title: 'Consent recorded', description: 'Private try-on is now available on your account.', variant: 'success' });
    },
    onError: (error: unknown) => {
      toast({
        title: 'Consent could not be recorded',
        description: error instanceof ApiError ? error.message : 'Please try again.',
        variant: 'error',
      });
    },
  });

  const withdrawMutation = useMutation({
    mutationFn: () => api.privacy.withdraw(),
    onSuccess: () => {
      setWithdrawOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['privacy', 'consent'] });
      void queryClient.invalidateQueries({ queryKey: ['tryon', 'history'] });
      toast({ title: 'Consent withdrawn', description: 'All stored input and output images were purged.', variant: 'success' });
    },
    onError: (error: unknown) => {
      toast({
        title: 'Withdrawal failed',
        description: error instanceof ApiError ? error.message : 'Please try again.',
        variant: 'error',
      });
    },
  });

  if (consentQuery.isLoading) return <LoadingState label="Loading privacy settings" />;
  if (consentQuery.isError) return <ErrorState title="Privacy settings could not load" onRetry={() => consentQuery.refetch()} />;

  const consent = consentQuery.data;

  return (
    <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
      <div className="space-y-5">
        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-zinc-900">Virtual try-on consent</h3>
              <p className="mt-1 text-xs leading-5 text-zinc-500">
                Consent is required before a portrait can be uploaded. The current policy version is v1.0.
              </p>
            </div>
            {consent?.active ? (
              <Badge variant="success" className="gap-1"><CheckCircle2 className="h-3 w-3" />Active</Badge>
            ) : (
              <Badge variant="neutral">Not granted</Badge>
            )}
          </div>

          {consent?.active ? (
            <>
              <dl className="mt-5 grid gap-3 rounded-md border border-zinc-100 bg-zinc-50 p-4 text-xs sm:grid-cols-2">
                <div><dt className="text-zinc-400">Policy version</dt><dd className="mt-1 font-medium text-zinc-900">{consent.policyVersion}</dd></div>
                <div><dt className="text-zinc-400">Purpose</dt><dd className="mt-1 font-medium text-zinc-900">Virtual try-on</dd></div>
                <div><dt className="text-zinc-400">Granted</dt><dd className="mt-1 text-zinc-700">{formatDateTime(consent.consentedAt)}</dd></div>
                <div><dt className="text-zinc-400">Withdrawn</dt><dd className="mt-1 text-zinc-700">Not withdrawn</dd></div>
              </dl>
              <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3">
                <p className="flex items-center gap-1.5 text-xs font-medium text-amber-900"><AlertTriangle className="h-3.5 w-3.5" />Withdrawing purges images immediately</p>
                <p className="mt-1 text-[11px] leading-5 text-amber-800">
                  Withdrawal marks every active consent record as withdrawn and deletes all stored portraits and previews
                  associated with your account. Existing credit balances are not affected.
                </p>
              </div>
              <Button variant="outline" className="mt-4 text-red-700 hover:bg-red-50" onClick={() => setWithdrawOpen(true)}>
                <Trash2 className="h-4 w-4" />
                Withdraw consent and delete images
              </Button>
            </>
          ) : (
            <div className="mt-5">
              <label className="flex items-start gap-3 rounded-md border border-zinc-200 p-3 text-xs leading-5 text-zinc-600">
                <Checkbox checked={accepted} onChange={(event) => setAccepted(event.target.checked)} className="mt-0.5" />
                <span>
                  I consent to the processing of my portrait for virtual try-on previews under policy v1.0. I understand
                  that inputs are retained for 24 hours, outputs for 7 days, and that I can withdraw at any time.
                </span>
              </label>
              <Button className="mt-4" disabled={!accepted} loading={giveMutation.isPending} onClick={() => giveMutation.mutate()}>
                <ShieldCheck className="h-4 w-4" />
                Grant consent
              </Button>
            </div>
          )}
        </Card>
      </div>

      <Card className="p-5">
        <h3 className="text-sm font-semibold text-zinc-900">Retention policy</h3>
        <div className="mt-4 space-y-4">
          {[
            { title: 'Portrait input', value: '24 hours', text: 'Deleted by the hourly retention job or immediately on request.' },
            { title: 'Try-on output', value: '7 days', text: 'Served only through an authenticated backend image proxy.' },
            { title: 'Object storage', value: 'Private bucket', text: 'No public bucket policy and no raw storage URLs in the browser.' },
            { title: 'Consent audit', value: 'Immutable record', text: 'Grant and withdrawal timestamps remain for accountability.' },
          ].map((item) => (
            <div key={item.title} className="border-b border-zinc-100 pb-3 last:border-0 last:pb-0">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-xs font-medium text-zinc-900">{item.title}</p>
                <p className="text-[11px] text-zinc-700">{item.value}</p>
              </div>
              <p className="mt-1 text-[11px] leading-5 text-zinc-500">{item.text}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-[10px] leading-5 text-zinc-400">
          Photos are stored privately and streamed only through authenticated endpoints.
        </p>
      </Card>

      <ConfirmDialog
        open={withdrawOpen}
        onOpenChange={setWithdrawOpen}
        title="Withdraw consent and delete all images?"
        description="This purges every portrait and try-on preview stored for your account. It cannot be undone, and you will need to grant consent again before another try-on."
        confirmLabel="Withdraw and purge"
        destructive
        loading={withdrawMutation.isPending}
        onConfirm={() => withdrawMutation.mutate()}
      />
    </div>
  );
}
