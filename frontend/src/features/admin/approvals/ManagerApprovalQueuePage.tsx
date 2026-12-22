import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ClipboardCheck, XCircle } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { formatDateTime, humanize } from '@/lib/format';
import { prettifyJson, shortId } from '@/features/admin/admin-utils';
import { useAuth } from '@/app/auth-provider';
import { useToast } from '@/components/ui/toast';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingState } from '@/components/shared/loading-state';
import { StatusBadge } from '@/components/shared/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import type { Approval, ApprovalStatus } from '@/types';

type Decision = 'approve' | 'reject';
type DecisionTarget = { approval: Approval; decision: Decision };

const statuses: ApprovalStatus[] = ['PENDING', 'APPROVED', 'REJECTED'];

function isApprovalStatus(value: string): value is ApprovalStatus {
  return value === 'PENDING' || value === 'APPROVED' || value === 'REJECTED';
}

export function ManagerApprovalQueuePage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<ApprovalStatus>('PENDING');
  const [decisionTarget, setDecisionTarget] = useState<DecisionTarget | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const canReview = user?.role === 'MANAGER' || user?.role === 'ADMIN';

  const approvalsQuery = useQuery({
    queryKey: ['admin', 'approvals', status],
    queryFn: () => api.admin.approvals.list(status),
    enabled: canReview,
  });

  useEffect(() => {
    setNote('');
    setError(null);
  }, [decisionTarget]);

  const decisionMutation = useMutation({
    mutationFn: ({ approval, decision, note: reviewNote }: DecisionTarget & { note: string }) => {
      const trimmed = reviewNote.trim() || undefined;
      return decision === 'approve'
        ? api.admin.approvals.approve(approval.id, trimmed)
        : api.admin.approvals.reject(approval.id, trimmed);
    },
    onSuccess: (updated, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'approvals'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'returns'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'promotions'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'vip-tiers'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
      setDecisionTarget(null);
      toast({
        title: variables.decision === 'approve' ? 'Request approved' : 'Request rejected',
        description: `${humanize(updated.requestType)} · ${humanize(updated.targetEntity)}`,
        variant: 'success',
      });
    },
    onError: (mutationError: Error) => {
      const message =
        mutationError instanceof ApiError ? mutationError.message : 'The decision could not be saved. Please try again.';
      setError(message);
      toast({ title: 'Decision failed', description: message, variant: 'error' });
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!decisionTarget) return;
    setError(null);
    decisionMutation.mutate({ ...decisionTarget, note });
  };

  if (!canReview) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Governance"
          title="Manager approvals"
          description="Review price changes, refunds, stock adjustments, and promotion activation requests."
        />
        <EmptyState
          icon={ClipboardCheck}
          title="Manager access required"
          description="Approval decisions are limited to manager and admin accounts. Ask a manager to review this queue."
        />
      </div>
    );
  }

  const approvals = approvalsQuery.data ?? [];
  const emptyTitle =
    status === 'PENDING'
      ? 'No requests awaiting review'
      : status === 'APPROVED'
        ? 'No approved requests'
        : 'No rejected requests';
  const emptyDescription =
    status === 'PENDING'
      ? 'Price changes, refunds, and stock adjustments routed for review will appear here.'
      : 'Reviewed requests are retained here as an audit trail.';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Governance"
        title="Manager approvals"
        description="Review price changes, refunds, stock adjustments, and promotion activation requests before they take effect."
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={status}
          onValueChange={(value) => {
            if (isApprovalStatus(value)) setStatus(value);
          }}
        >
          <TabsList>
            {statuses.map((option) => (
              <TabsTrigger key={option} value={option}>
                {humanize(option)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400 tabular-nums">
          {approvalsQuery.isLoading ? 'Loading requests' : `${approvals.length} ${status.toLowerCase()}`}
        </p>
      </div>

      {approvalsQuery.isLoading ? (
        <LoadingState label="Loading approval requests" />
      ) : approvalsQuery.isError ? (
        <ErrorState
          title="Approval requests could not load"
          description="Check the API connection and try again."
          onRetry={() => approvalsQuery.refetch()}
        />
      ) : approvals.length === 0 ? (
        <EmptyState icon={ClipboardCheck} title={emptyTitle} description={emptyDescription} />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {approvals.map((approval) => {
            const payload = prettifyJson(approval.payloadJson);
            return (
              <Card key={approval.id} className="flex flex-col">
                <CardHeader className="gap-3 border-b border-zinc-100">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={approval.requestType} />
                    <StatusBadge status={approval.status} />
                    <span className="ml-auto text-[11px] text-zinc-500 tabular-nums">
                      {formatDateTime(approval.createdAt)}
                    </span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-400">Target</p>
                      <p className="mt-1 text-sm text-zinc-900">{humanize(approval.targetEntity)}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-zinc-500" title={approval.targetId ?? undefined}>
                        {shortId(approval.targetId)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-400">Requester</p>
                      <p className="mt-1 font-mono text-[11px] text-zinc-600" title={approval.requestedBy}>
                        {shortId(approval.requestedBy)}
                      </p>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="flex-1 space-y-4 p-5">
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-400">Justification</p>
                    <p className="mt-1 text-sm leading-6 text-zinc-700">{approval.justification}</p>
                  </div>

                  {payload ? (
                    <div>
                      <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-400">Payload</p>
                      <pre className="mt-1 max-h-40 overflow-auto rounded-md border border-zinc-200 bg-zinc-50 p-3 font-mono text-[11px] leading-5 text-zinc-600">
                        {payload}
                      </pre>
                    </div>
                  ) : null}

                  {approval.status !== 'PENDING' ? (
                    <div className="rounded-md border border-zinc-200 bg-zinc-50 p-3 text-[11px] leading-5 text-zinc-600">
                      <p className="font-medium text-zinc-900">Review</p>
                      <p className="mt-1">
                        {humanize(approval.status)} {formatDateTime(approval.reviewedAt)} by{' '}
                        <span className="font-mono">{shortId(approval.reviewedBy)}</span>
                      </p>
                      {approval.reviewNote ? <p className="mt-1">Note: {approval.reviewNote}</p> : null}
                    </div>
                  ) : null}
                </CardContent>

                {approval.status === 'PENDING' ? (
                  <CardFooter className="gap-2 border-t border-zinc-100 p-5">
                    <Button onClick={() => setDecisionTarget({ approval, decision: 'approve' })}>
                      <Check className="h-4 w-4" />
                      Approve
                    </Button>
                    <Button
                      variant="outline"
                      className="text-red-700 hover:bg-red-50"
                      onClick={() => setDecisionTarget({ approval, decision: 'reject' })}
                    >
                      <XCircle className="h-4 w-4" />
                      Reject
                    </Button>
                  </CardFooter>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}

      <Dialog
        open={decisionTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDecisionTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{decisionTarget?.decision === 'approve' ? 'Approve request' : 'Reject request'}</DialogTitle>
            <DialogDescription>
              {decisionTarget
                ? `${humanize(decisionTarget.approval.requestType)} · ${humanize(decisionTarget.approval.targetEntity)}. ${
                    decisionTarget.decision === 'approve'
                      ? 'Approving applies the requested change server-side.'
                      : 'Rejecting closes the request without applying the change.'
                  }`
                : 'Record the review decision.'}
            </DialogDescription>
          </DialogHeader>

          {decisionTarget ? (
            <form onSubmit={handleSubmit}>
              <div className="space-y-4 px-5 pb-5">
                {error ? (
                  <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                    {error}
                  </div>
                ) : null}
                <div>
                  <Label htmlFor="approval-note">Review note</Label>
                  <Textarea
                    id="approval-note"
                    rows={3}
                    className="mt-1.5"
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder={
                      decisionTarget.decision === 'approve'
                        ? 'Context for the audit trail (optional).'
                        : 'Explain the rejection for the requester (optional).'
                    }
                  />
                  <p className="mt-1 text-[11px] text-zinc-500">
                    Optional. The note is stored with the approval record.
                  </p>
                </div>
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setDecisionTarget(null)}
                  disabled={decisionMutation.isPending}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant={decisionTarget.decision === 'approve' ? 'default' : 'destructive'}
                  loading={decisionMutation.isPending}
                >
                  {decisionTarget.decision === 'approve' ? 'Approve request' : 'Reject request'}
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
