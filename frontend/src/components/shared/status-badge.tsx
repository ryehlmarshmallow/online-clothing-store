import { Badge } from '@/components/ui/badge';
import { humanize } from '@/lib/format';

type Tone = 'default' | 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'dark';

const tones: Record<string, Tone> = {
  ACTIVE: 'success',
  HIDDEN: 'neutral',
  NEW: 'info',
  CONFIRMED: 'info',
  PREPARING: 'warning',
  SHIPPED: 'info',
  COMPLETED: 'success',
  CANCELLED: 'danger',
  EXPIRED: 'neutral',
  PENDING: 'warning',
  PAID: 'success',
  FAILED: 'danger',
  REFUNDED: 'neutral',
  PROCESSING: 'info',
  SUCCEEDED: 'success',
  TIMEOUT: 'warning',
  DELETED: 'neutral',
  OPEN: 'info',
  AWAITING_MANAGER: 'warning',
  APPROVED: 'success',
  REJECTED: 'danger',
  CLOSED: 'neutral',
  PASSED: 'success',
  PENDING_APPROVAL: 'warning',
  INACTIVE: 'neutral',
  INTAKE: 'success',
  RESERVE: 'info',
  RELEASE: 'warning',
  FULFILL_DEDUCT: 'dark',
  RETURN_RESTOCK: 'success',
  MANAGER_ADJUST: 'warning',
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return <Badge variant={tones[status] ?? 'default'}>{label ?? humanize(status)}</Badge>;
}
