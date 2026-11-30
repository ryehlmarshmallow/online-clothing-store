import { useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Camera, Clock, ImageOff, Trash2 } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { formatDateTime, formatNumber, humanize } from '@/lib/format';
import { useToast } from '@/components/ui/toast';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingState } from '@/components/shared/loading-state';
import { StatusBadge } from '@/components/shared/status-badge';
import type { TryOnSession } from '@/types';

export function TryOnHistoryTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [pendingDelete, setPendingDelete] = useState<TryOnSession | null>(null);

  const historyQuery = useQuery({ queryKey: ['tryon', 'history'], queryFn: api.tryon.history });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.tryon.deleteImages(id),
    onSuccess: () => {
      toast({ title: 'Images deleted', description: 'The stored input and output objects were purged.', variant: 'success' });
      void queryClient.invalidateQueries({ queryKey: ['tryon', 'history'] });
      setPendingDelete(null);
    },
    onError: (error: unknown) => {
      toast({
        title: 'Images could not be deleted',
        description: error instanceof ApiError ? error.message : 'Please try again.',
        variant: 'error',
      });
    },
  });

  if (historyQuery.isLoading) return <LoadingState label="Loading try-on history" />;
  if (historyQuery.isError) return <ErrorState title="Try-on history could not load" onRetry={() => historyQuery.refetch()} />;

  const sessions = historyQuery.data ?? [];
  if (sessions.length === 0) {
    return (
      <EmptyState
        icon={Camera}
        title="No try-on sessions yet"
        description="Open any product and choose Virtual try-on. You have three free credits if your phone is verified."
        action={<Link to="/" className={buttonVariants()}>Browse the collection</Link>}
      />
    );
  }

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        {sessions.map((session) => (
          <Card key={session.id} className="overflow-hidden">
            <div className="flex gap-4 p-4">
              <div className="h-28 w-24 shrink-0 overflow-hidden rounded-md bg-zinc-100">
                {session.outputUrl ? (
                  <img src={session.outputUrl} alt={session.productName ?? 'Try-on preview'} className="h-full w-full object-cover" />
                ) : session.inputUrl ? (
                  <img src={session.inputUrl} alt="Uploaded portrait" className="h-full w-full object-cover opacity-80" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-zinc-400"><ImageOff className="h-5 w-5" /></div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-zinc-900">{session.productName ?? 'Virtual try-on'}</p>
                    <p className="mt-1 text-[11px] text-zinc-500">{formatDateTime(session.createdAt)}</p>
                  </div>
                  <StatusBadge status={session.status} />
                </div>
                <div className="mt-3 space-y-1 text-[10px] text-zinc-500">
                  <p className="flex items-center gap-1.5"><Clock className="h-3 w-3" />{session.latencyMs ? `${session.latencyMs} ms` : 'No inference cost'}</p>
                  <p>Credits {session.status === 'SUCCEEDED' ? '−1' : '0'} · render cost {formatNumber(session.estimatedCostVnd)} đ</p>
                  {session.errorMessage ? <p className="line-clamp-2 text-red-600">{session.errorMessage}</p> : null}
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-zinc-100 px-4 py-2.5">
              <Badge variant="neutral">{session.providerName ?? humanize(session.status)}</Badge>
              <div className="flex items-center gap-1">
                {session.inputAvailable ? (
                  <a href={session.inputUrl ?? '#'} target="_blank" rel="noreferrer" className="rounded-md px-2 py-1 text-[11px] text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900">Input</a>
                ) : null}
                {session.outputAvailable ? (
                  <a href={session.outputUrl ?? '#'} target="_blank" rel="noreferrer" className="rounded-md px-2 py-1 text-[11px] text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900">Preview</a>
                ) : null}
                <button
                  type="button"
                  onClick={() => setPendingDelete(session)}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-zinc-500 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => (!open ? setPendingDelete(null) : undefined)}
        title="Delete these images?"
        description="Both the private portrait and the generated preview will be purged from object storage immediately. This cannot be undone."
        confirmLabel="Delete images"
        destructive
        loading={deleteMutation.isPending}
        onConfirm={() => pendingDelete && deleteMutation.mutate(pendingDelete.id)}
      />
    </>
  );
}
