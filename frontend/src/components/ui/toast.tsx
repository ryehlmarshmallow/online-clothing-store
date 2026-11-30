import * as React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';

type ToastVariant = 'default' | 'success' | 'error' | 'info';
export type ToastInput = {
  title: string;
  description?: string;
  variant?: ToastVariant;
};
type ToastItem = ToastInput & { id: number };

const ToastContext = React.createContext<{ toast: (input: ToastInput) => void } | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<ToastItem[]>([]);
  const nextId = React.useRef(0);

  const toast = React.useCallback((input: ToastInput) => {
    const id = ++nextId.current;
    setItems((current) => [...current, { ...input, id }]);
    window.setTimeout(() => {
      setItems((current) => current.filter((item) => item.id !== id));
    }, 4800);
  }, []);

  const dismiss = (id: number) => setItems((current) => current.filter((item) => item.id !== id));

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2">
        {items.map((item) => {
          const Icon =
            item.variant === 'success'
              ? CheckCircle2
              : item.variant === 'error'
                ? AlertCircle
                : item.variant === 'info'
                  ? Info
                  : CheckCircle2;
          return (
            <div
              key={item.id}
              role="status"
              className={cn(
                'animate-toast-in pointer-events-auto flex items-start gap-3 rounded-lg border bg-white p-4 shadow-lg',
                item.variant === 'error' ? 'border-red-200' : 'border-zinc-200',
              )}
            >
              <Icon
                className={cn(
                  'mt-0.5 h-4 w-4 shrink-0',
                  item.variant === 'error' ? 'text-red-600' : 'text-emerald-600',
                )}
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-zinc-900">{item.title}</p>
                {item.description ? (
                  <p className="mt-0.5 text-xs leading-5 text-zinc-500">{item.description}</p>
                ) : null}
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismiss(item.id)}
                className="text-zinc-400 hover:text-zinc-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = React.useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}
