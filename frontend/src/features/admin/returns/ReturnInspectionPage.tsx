import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, Check, RotateCcw, ShieldCheck, XCircle } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { formatDateTime, formatVnd, humanize } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useToast } from '@/components/ui/toast';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingState } from '@/components/shared/loading-state';
import { StatusBadge } from '@/components/shared/status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import type { ReturnCase } from '@/types';

type InspectionResult = 'PASSED' | 'FAILED';
type CaseFilter = 'OPEN' | 'ALL';

export function ReturnInspectionPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<CaseFilter>('OPEN');
  const [inspectTarget, setInspectTarget] = useState<ReturnCase | null>(null);
  const [result, setResult] = useState<InspectionResult>('PASSED');
  const [note, setNote] = useState('');
  const [replacementVariantId, setReplacementVariantId] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const returnsQuery = useQuery({
    queryKey: ['admin', 'returns'],
    queryFn: api.admin.returns.list,
  });

  const cases = useMemo(() => returnsQuery.data ?? [], [returnsQuery.data]);
  const openCases = useMemo(() => cases.filter((item) => item.status === 'OPEN'), [cases]);
  const visibleCases = filter === 'OPEN' ? openCases : cases;

  useEffect(() => {
    if (!inspectTarget) return;
    setResult('PASSED');
    setNote('');
    setReplacementVariantId('');
    setRefundAmount('');
    setErrors({});
  }, [inspectTarget]);

  const inspectMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: {
        inspectionStatus: InspectionResult;
        inspectionNote?: string;
        replacementVariantId?: string;
        refundAmountVnd?: number;
      };
    }) => api.admin.returns.inspect(id, payload),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'returns'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'approvals'] });
      setInspectTarget(null);
      const description =
        updated.inspectionStatus === 'FAILED'
          ? `${updated.caseCode} was rejected at inspection.`
          : updated.caseType === 'REFUND'
            ? `${updated.caseCode} passed inspection and is awaiting manager refund approval.`
            : `${updated.caseCode} passed inspection and the exchange was recorded.`;
      toast({ title: 'Inspection recorded', description, variant: 'success' });
    },
    onError: (error: Error) => {
      const message = error instanceof ApiError ? error.message : 'The inspection could not be recorded. Please try again.';
      setErrors({ form: message });
      toast({ title: 'Inspection failed', description: message, variant: 'error' });
    },
  });

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!inspectTarget) return;

    const nextErrors: Record<string, string> = {};
    if (result === 'FAILED' && !note.trim()) {
      nextErrors.note = 'Explain why the garment failed inspection.';
    }
    if (result === 'PASSED' && inspectTarget.caseType === 'EXCHANGE' && !replacementVariantId.trim()) {
      nextErrors.replacementVariantId = 'Enter the replacement variant ID for the exchange.';
    }
    if (result === 'PASSED' && inspectTarget.caseType === 'REFUND' && refundAmount.trim()) {
      const amount = Number(refundAmount);
      if (!Number.isInteger(amount) || amount < 0) {
        nextErrors.refundAmount = 'Enter a whole VND amount of 0 or more.';
      }
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    inspectMutation.mutate({
      id: inspectTarget.id,
      payload: {
        inspectionStatus: result,
        inspectionNote: note.trim() || undefined,
        ...(result === 'PASSED' && inspectTarget.caseType === 'EXCHANGE'
          ? { replacementVariantId: replacementVariantId.trim() }
          : {}),
        ...(result === 'PASSED' && inspectTarget.caseType === 'REFUND' && refundAmount.trim()
          ? { refundAmountVnd: Math.round(Number(refundAmount)) }
          : {}),
      },
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Aftercare"
        title="Return inspection"
        description="Evaluate returned garments physically, record the outcome, and route refunds to manager approval."
      />

      <Card>
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <div className="flex gap-3">
            <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" strokeWidth={1.7} />
            <div>
              <p className="text-xs font-medium text-zinc-900">Seven-day return window</p>
              <p className="mt-1 text-[11px] leading-5 text-zinc-500">
                Returns open after an order is completed and remain available for seven days. Cases outside that
                window cannot be created by the customer.
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" strokeWidth={1.7} />
            <div>
              <p className="text-xs font-medium text-zinc-900">Physical inspection required</p>
              <p className="mt-1 text-[11px] leading-5 text-zinc-500">
                Check wear, tags, and condition before passing a case. A failed inspection rejects the return; a passed
                refund is queued for manager approval.
              </p>
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex flex-col gap-3 border-b border-zinc-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <Tabs value={filter} onValueChange={(value) => setFilter(value === 'ALL' ? 'ALL' : 'OPEN')}>
            <TabsList>
              <TabsTrigger value="OPEN">Awaiting inspection</TabsTrigger>
              <TabsTrigger value="ALL">All cases</TabsTrigger>
            </TabsList>
          </Tabs>
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400 tabular-nums">
            {returnsQuery.isLoading
              ? 'Loading cases'
              : `${visibleCases.length} ${filter === 'OPEN' ? 'awaiting' : 'total'} · ${openCases.length} open`}
          </p>
        </div>

        {returnsQuery.isLoading ? (
          <LoadingState label="Loading return cases" />
        ) : returnsQuery.isError ? (
          <div className="p-5">
            <ErrorState
              title="Return cases could not load"
              description="Check the API connection and try again."
              onRetry={() => returnsQuery.refetch()}
            />
          </div>
        ) : visibleCases.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={RotateCcw}
              title={filter === 'OPEN' ? 'No returns awaiting inspection' : 'No return cases yet'}
              description={
                filter === 'OPEN'
                  ? 'New customer return requests appear here for physical inspection.'
                  : 'Return requests from completed orders will be collected here.'
              }
            />
          </div>
        ) : (
          <Table className="min-w-245">
            <TableHeader>
              <TableRow>
                <TableHead>Case</TableHead>
                <TableHead>Order</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Inspection</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Refund</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleCases.map((returnCase) => (
                <TableRow key={returnCase.id}>
                  <TableCell>
                    <p className="font-mono text-xs font-medium text-zinc-900">{returnCase.caseCode}</p>
                    <p className="mt-0.5 text-[11px] text-zinc-500">{formatDateTime(returnCase.createdAt)}</p>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-zinc-700">{returnCase.orderCode}</TableCell>
                  <TableCell>
                    <Badge variant={returnCase.caseType === 'REFUND' ? 'info' : 'neutral'}>
                      {humanize(returnCase.caseType)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <p className="text-xs text-zinc-700">{humanize(returnCase.reasonCode)}</p>
                    {returnCase.customerNote ? (
                      <p className="mt-0.5 max-w-50 truncate text-[11px] text-zinc-500" title={returnCase.customerNote}>
                        {returnCase.customerNote}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={returnCase.inspectionStatus} />
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={returnCase.status} />
                  </TableCell>
                  <TableCell className="text-right text-xs text-zinc-700 tabular-nums">
                    {returnCase.refundAmountVnd === null ? 'Pending' : formatVnd(returnCase.refundAmountVnd)}
                  </TableCell>
                  <TableCell className="text-right">
                    {returnCase.status === 'OPEN' ? (
                      <Button variant="outline" size="sm" onClick={() => setInspectTarget(returnCase)}>
                        Inspect
                      </Button>
                    ) : (
                      <span className="text-[11px] text-zinc-500">Reviewed</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <Dialog
        open={inspectTarget !== null}
        onOpenChange={(open) => {
          if (!open) setInspectTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Inspect return case</DialogTitle>
            <DialogDescription>
              {inspectTarget
                ? `${inspectTarget.caseCode} · order ${inspectTarget.orderCode}`
                : 'Record the physical inspection outcome.'}
            </DialogDescription>
          </DialogHeader>

          {inspectTarget ? (
            <form onSubmit={handleSubmit}>
              <div className="space-y-5 px-5 pb-5">
                {errors.form ? (
                  <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                    {errors.form}
                  </div>
                ) : null}

                <div className="grid grid-cols-2 gap-3 rounded-md border border-zinc-200 bg-zinc-50 p-3 text-xs">
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-500">Case type</p>
                    <p className="mt-1 text-zinc-900">{humanize(inspectTarget.caseType)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-500">Reason</p>
                    <p className="mt-1 text-zinc-900">{humanize(inspectTarget.reasonCode)}</p>
                  </div>
                  {inspectTarget.customerNote ? (
                    <div className="col-span-2">
                      <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-500">Customer note</p>
                      <p className="mt-1 leading-5 text-zinc-700">{inspectTarget.customerNote}</p>
                    </div>
                  ) : null}
                </div>

                <div>
                  <Label>Inspection outcome</Label>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setResult('PASSED')}
                      aria-pressed={result === 'PASSED'}
                      className={cn(
                        'rounded-md border p-3 text-left transition-colors',
                        result === 'PASSED'
                          ? 'border-zinc-900 bg-zinc-900 text-white'
                          : 'border-zinc-200 bg-white text-zinc-900 hover:border-zinc-400',
                      )}
                    >
                      <span className="flex items-center gap-1.5 text-xs font-medium">
                        <Check className="h-3.5 w-3.5" />
                        Passed
                      </span>
                      <span
                        className={cn(
                          'mt-1 block text-[11px] leading-5',
                          result === 'PASSED' ? 'text-zinc-300' : 'text-zinc-500',
                        )}
                      >
                        Garment is resaleable and eligible for refund or exchange.
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setResult('FAILED')}
                      aria-pressed={result === 'FAILED'}
                      className={cn(
                        'rounded-md border p-3 text-left transition-colors',
                        result === 'FAILED'
                          ? 'border-red-700 bg-red-700 text-white'
                          : 'border-zinc-200 bg-white text-zinc-900 hover:border-zinc-400',
                      )}
                    >
                      <span className="flex items-center gap-1.5 text-xs font-medium">
                        <XCircle className="h-3.5 w-3.5" />
                        Failed
                      </span>
                      <span
                        className={cn(
                          'mt-1 block text-[11px] leading-5',
                          result === 'FAILED' ? 'text-red-100' : 'text-zinc-500',
                        )}
                      >
                        Rejects the return and closes the case.
                      </span>
                    </button>
                  </div>
                </div>

                <div>
                  <Label htmlFor="inspection-note">Inspection note</Label>
                  <Textarea
                    id="inspection-note"
                    rows={3}
                    className="mt-1.5"
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder="Condition of the garment, missing tags, or exchange details."
                  />
                  {errors.note ? (
                    <p className="mt-1 text-[11px] text-red-600">{errors.note}</p>
                  ) : (
                    <p className="mt-1 text-[11px] text-zinc-500">
                      Required when the inspection fails. Visible to the team reviewing the case.
                    </p>
                  )}
                </div>

                {result === 'PASSED' && inspectTarget.caseType === 'EXCHANGE' ? (
                  <div>
                    <Label htmlFor="replacement-variant">Replacement variant ID</Label>
                    <Input
                      id="replacement-variant"
                      className="mt-1.5 font-mono text-xs"
                      value={replacementVariantId}
                      onChange={(event) => setReplacementVariantId(event.target.value)}
                      placeholder="00000000-0000-0000-0000-000000000000"
                      autoComplete="off"
                    />
                    {errors.replacementVariantId ? (
                      <p className="mt-1 text-[11px] text-red-600">{errors.replacementVariantId}</p>
                    ) : (
                      <p className="mt-1 text-[11px] text-zinc-500">
                        Use the variant ID from the product catalogue for the replacement size or colour.
                      </p>
                    )}
                  </div>
                ) : null}

                {result === 'PASSED' && inspectTarget.caseType === 'REFUND' ? (
                  <div>
                    <Label htmlFor="refund-amount">Refund amount (VND)</Label>
                    <Input
                      id="refund-amount"
                      type="number"
                      min={0}
                      step={1000}
                      className="mt-1.5 tabular-nums"
                      value={refundAmount}
                      onChange={(event) => setRefundAmount(event.target.value)}
                      placeholder="Leave blank for the full order total"
                    />
                    {errors.refundAmount ? (
                      <p className="mt-1 text-[11px] text-red-600">{errors.refundAmount}</p>
                    ) : (
                      <p className="mt-1 text-[11px] text-zinc-500">
                        Optional. Leave blank and the server uses the order total on record. The refund is queued for
                        manager approval.
                      </p>
                    )}
                  </div>
                ) : null}
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setInspectTarget(null)}
                  disabled={inspectMutation.isPending}
                >
                  Cancel
                </Button>
                <Button type="submit" loading={inspectMutation.isPending}>
                  Record inspection
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
