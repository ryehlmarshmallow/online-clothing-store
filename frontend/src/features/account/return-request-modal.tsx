import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { RotateCcw } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useToast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { Order, ReturnCaseType } from '@/types';

const reasons = [
  { value: 'SIZE_MISMATCH', label: 'Size does not fit' },
  { value: 'FIT_ISSUE', label: 'Cut or fit is not as expected' },
  { value: 'COLOR_DIFFERENCE', label: 'Colour differs from the image' },
  { value: 'DAMAGED', label: 'Item arrived damaged' },
  { value: 'WRONG_ITEM', label: 'Wrong item received' },
  { value: 'OTHER', label: 'Other reason' },
];

export function ReturnRequestModal({
  order,
  open,
  onOpenChange,
}: {
  order: Order | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [caseType, setCaseType] = useState<ReturnCaseType>('REFUND');
  const [reasonCode, setReasonCode] = useState('SIZE_MISMATCH');
  const [note, setNote] = useState('');
  const [evidence, setEvidence] = useState('');
  const [error, setError] = useState('');

  const mutation = useMutation({
    mutationFn: () => {
      if (!order) throw new Error('No order selected');
      return api.orders.createReturn(order.id, {
        caseType,
        reasonCode,
        customerNote: note || undefined,
        evidenceUrls: evidence.trim() ? [evidence.trim()] : undefined,
      });
    },
    onSuccess: (returnCase) => {
      toast({
        title: 'Return request created',
        description: `${returnCase.caseCode} is awaiting quality inspection.`,
        variant: 'success',
      });
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      setNote('');
      setEvidence('');
      onOpenChange(false);
    },
    onError: (err: unknown) => {
      setError(err instanceof ApiError ? err.message : 'The return request could not be created.');
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Request a return</DialogTitle>
          <DialogDescription>
            {order ? `Order ${order.orderCode}. Returns are accepted within 7 days of delivery and subject to physical inspection.` : ''}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 px-5 pb-6">
          <div className="grid grid-cols-2 gap-2">
            {(['REFUND', 'EXCHANGE'] as ReturnCaseType[]).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setCaseType(type)}
                className={`rounded-md border p-3 text-left text-sm ${caseType === type ? 'border-zinc-900 bg-zinc-50 font-medium text-zinc-900' : 'border-zinc-200 text-zinc-600'}`}
              >
                {type === 'REFUND' ? 'Refund' : 'Exchange'}
                <span className="mt-0.5 block text-[10px] font-normal text-zinc-500">
                  {type === 'REFUND' ? 'Money returned after inspection' : 'Swap size or colour if stock allows'}
                </span>
              </button>
            ))}
          </div>
          <div>
            <Label htmlFor="return-reason">Reason</Label>
            <Select id="return-reason" className="mt-2" value={reasonCode} onChange={(event) => setReasonCode(event.target.value)}>
              {reasons.map((reason) => <option key={reason.value} value={reason.value}>{reason.label}</option>)}
            </Select>
          </div>
          <div>
            <Label htmlFor="return-note">Note for the returns team</Label>
            <Textarea id="return-note" className="mt-2" placeholder="Share fit details or the issue you found." value={note} onChange={(event) => setNote(event.target.value)} />
          </div>
          <div>
            <Label htmlFor="return-evidence">Evidence image URL (optional)</Label>
            <Input id="return-evidence" className="mt-2" placeholder="https://..." value={evidence} onChange={(event) => setEvidence(event.target.value)} />
          </div>
          {error ? <p className="text-xs text-red-600">{error}</p> : null}
          <DialogFooter className="px-0 pb-0">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button loading={mutation.isPending} onClick={() => mutation.mutate()}>
              <RotateCcw className="h-4 w-4" />
              Submit request
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
