import { cn } from '@/lib/utils';
import { formatVnd } from '@/lib/format';

export function PriceDisplay({
  value,
  className,
  suffix,
}: {
  value: number | null | undefined;
  className?: string;
  suffix?: string;
}) {
  return (
    <span className={cn('tabular-nums tracking-tight', className)}>
      {formatVnd(value)}
      {suffix ? <span className="ml-1 text-xs font-normal text-zinc-500">{suffix}</span> : null}
    </span>
  );
}
