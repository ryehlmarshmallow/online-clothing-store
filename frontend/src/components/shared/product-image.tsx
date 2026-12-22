import * as React from 'react';
import { ImageOff } from 'lucide-react';
import { mediaUrl } from '@/lib/media';
import { cn } from '@/lib/utils';

export function ProductImage({
  storageKey,
  alt,
  className,
  imageClassName,
}: {
  storageKey: string | null | undefined;
  alt: string;
  className?: string;
  imageClassName?: string;
}) {
  const [failedSource, setFailedSource] = React.useState<string | null>(null);
  const source = mediaUrl(storageKey);
  const showImage = Boolean(source) && failedSource !== source;

  return (
    <div className={cn('relative overflow-hidden bg-zinc-100', className)}>
      {showImage ? (
        <img
          src={source}
          alt={alt}
          loading="lazy"
          onError={() => setFailedSource(source)}
          className={cn('h-full w-full object-cover transition-transform duration-500', imageClassName)}
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[linear-gradient(135deg,#f4f4f5_0%,#e4e4e7_100%)] text-zinc-400">
          <ImageOff className="h-6 w-6" strokeWidth={1.5} />
          <span className="text-[10px] font-medium uppercase tracking-[0.14em]">Lookbook</span>
        </div>
      )}
    </div>
  );
}
