import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  Check,
  ImagePlus,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  Timer,
  Upload,
} from 'lucide-react';
import { useAuth } from '@/app/auth-provider';
import { api, ApiError } from '@/lib/api';
import { useToast } from '@/components/ui/toast';
import { Button, buttonVariants } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { showDemoHelpers } from '@/lib/demo-mode';
import { formatNumber } from '@/lib/format';
import { buildAuthLink } from '@/lib/redirect';
import type { Consent, TryOnSession } from '@/types';

type Step = 'consent' | 'upload' | 'processing' | 'result' | 'error';

const PORTRAIT_MAX_DIMENSION = 1536;
const PORTRAIT_JPEG_QUALITY = 0.92;

function portraitBaseName(name: string): string {
  const withoutExtension = name.replace(/\.[^./\\]+$/, '');
  return withoutExtension || 'portrait';
}

async function normalizePortrait(file: File): Promise<File> {
  const name = `${portraitBaseName(file.name)}.jpg`;
  try {
    if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') return file;
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    try {
      const longestSide = Math.max(bitmap.width, bitmap.height);
      const scale = longestSide > PORTRAIT_MAX_DIMENSION ? PORTRAIT_MAX_DIMENSION / longestSide : 1;
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) return file;
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, width, height);
      context.drawImage(bitmap, 0, 0, width, height);
      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, 'image/jpeg', PORTRAIT_JPEG_QUALITY);
      });
      if (!blob) return file;
      return new File([blob], name, { type: 'image/jpeg', lastModified: file.lastModified });
    } finally {
      if (typeof bitmap.close === 'function') bitmap.close();
    }
  } catch {
    return file;
  }
}

function processingStage(elapsedSeconds: number): { title: string; description: string } {
  if (elapsedSeconds < 10) {
    return {
      title: 'Preparing your portrait',
      description: 'Reading the photo, correcting its orientation, and normalizing it for a clean composite.',
    };
  }
  if (elapsedSeconds < 25) {
    return {
      title: 'Tailoring the garment',
      description: 'Matching the item to your pose, proportions, and lighting.',
    };
  }
  if (elapsedSeconds < 45) {
    return {
      title: 'Rendering the preview',
      description: 'Compositing the final image. This usually completes within 30–60 seconds (up to 90 seconds).',
    };
  }
  return {
    title: 'This is taking longer than usual',
    description:
      'The provider is still responding. If it does not finish, the session closes automatically and no credit is charged.',
  };
}

export function TryOnModal({
  open,
  onOpenChange,
  product,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: { id: string; name: string };
}) {
  const { user } = useAuth();
  const location = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>('consent');
  const [accepted, setAccepted] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [result, setResult] = useState<TryOnSession | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const searchParams = new URLSearchParams(location.search);
  searchParams.set('tryon', '1');
  const tryOnReturnPath = `${location.pathname}?${searchParams.toString()}`;

  const consentQuery = useQuery({
    queryKey: ['privacy', 'consent'],
    queryFn: api.privacy.consent,
    enabled: open && Boolean(user),
  });
  const balanceQuery = useQuery({
    queryKey: ['credits', 'balance'],
    queryFn: api.credits.balance,
    enabled: open && Boolean(user),
  });

  useEffect(() => {
    if (!open) return;
    setStep('consent');
    setAccepted(false);
    setFile(null);
    setPreview(null);
    setResult(null);
    setErrorMessage('');
  }, [open]);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    setElapsedSeconds(0);
    if (step !== 'processing') return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((seconds) => seconds + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [step]);

  useEffect(() => {
    if (open && consentQuery.data?.active) {
      setStep('upload');
    }
  }, [open, consentQuery.data]);

  const consentMutation = useMutation({
    mutationFn: () => api.privacy.giveConsent({ policyVersion: 'v1.0', disclaimerAccepted: true }),
    onSuccess: (consent: Consent) => {
      queryClient.setQueryData(['privacy', 'consent'], consent);
      setStep('upload');
      toast({ title: 'Consent recorded', description: 'You can withdraw at any time from your account.', variant: 'success' });
    },
    onError: (error: unknown) => {
      toast({
        title: 'Consent could not be recorded',
        description: error instanceof ApiError ? error.message : 'Please try again.',
        variant: 'error',
      });
    },
  });

  const generateMutation = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error('Please choose a portrait first.');
      const normalized = await normalizePortrait(file);
      return api.tryon.generate(product.id, normalized);
    },
    onMutate: () => {
      setStep('processing');
      setErrorMessage('');
    },
    onSuccess: (session) => {
      setResult(session);
      if (session.status === 'SUCCEEDED') {
        setStep('result');
        void queryClient.invalidateQueries({ queryKey: ['credits', 'balance'] });
        void queryClient.invalidateQueries({ queryKey: ['tryon', 'history'] });
        toast({ title: 'Preview ready', description: 'One try-on credit was used.', variant: 'success' });
      } else {
        setStep('error');
        setErrorMessage(session.errorMessage ?? 'The try-on could not be generated.');
        void queryClient.invalidateQueries({ queryKey: ['credits', 'balance'] });
        void queryClient.invalidateQueries({ queryKey: ['tryon', 'history'] });
      }
    },
    onError: (error: unknown) => {
      setStep('error');
      setErrorMessage(error instanceof ApiError ? error.message : 'The try-on could not be generated.');
      void queryClient.invalidateQueries({ queryKey: ['credits', 'balance'] });
      void queryClient.invalidateQueries({ queryKey: ['tryon', 'history'] });
    },
  });

  const balance = balanceQuery.data?.balance ?? 0;
  const consentActive = Boolean(consentQuery.data?.active);
  const stage = processingStage(elapsedSeconds);

  return (
    <Dialog open={open} onOpenChange={onOpenChange} dismissible={step !== 'processing'}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Badge variant="neutral" className="gap-1">
              <Sparkles className="h-3 w-3" />
              Virtual try-on
            </Badge>
            {user ? <Badge variant="info">{formatNumber(balance)} credits</Badge> : null}
          </div>
          <DialogTitle className="text-lg">Try on {product.name}</DialogTitle>
          <DialogDescription>
            A simulated preview composited on your portrait. This is a styling aid, not a photograph or a fit guarantee.
          </DialogDescription>
        </DialogHeader>

        <div className="px-5 pb-6">
          {!user ? (
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-6 text-center">
              <Lock className="mx-auto h-6 w-6 text-zinc-400" />
              <h3 className="mt-3 text-sm font-semibold text-zinc-900">Sign in to use the fitting room</h3>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-zinc-500">
                Portraits are private to your account. New customers receive three free try-ons after phone verification.
              </p>
              <Link
                to={buildAuthLink('/login', tryOnReturnPath)}
                onClick={() => onOpenChange(false)}
                className={buttonVariants({ className: 'mt-4' })}
              >
                Sign in
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : !user.phoneVerified ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-5">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <div>
                  <h3 className="text-sm font-semibold text-amber-900">Verify your phone first</h3>
                  <p className="mt-1 text-xs leading-5 text-amber-800">
                    A verified phone number is required for private try-on sessions. You can verify it in your account.
                  </p>
                  <Link to="/account" onClick={() => onOpenChange(false)} className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-amber-900 underline underline-offset-4">
                    Go to account
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          ) : step === 'consent' ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-zinc-200 p-4">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-zinc-700" />
                  <h3 className="text-sm font-semibold text-zinc-900">Privacy and consent</h3>
                </div>
                <ul className="mt-3 space-y-2 text-xs leading-5 text-zinc-600">
                  <li className="flex gap-2"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-zinc-400" />Your portrait is stored privately and deleted automatically after 24 hours.</li>
                  <li className="flex gap-2"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-zinc-400" />The generated preview is kept for 7 days, and you can delete it immediately.</li>
                  <li className="flex gap-2"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-zinc-400" />Withdrawing consent purges every input and output image linked to your account.</li>
                  <li className="flex gap-2"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-zinc-400" />One credit is deducted only after a successful generation. Failures cost nothing.</li>
                </ul>
              </div>
              <label className="flex items-start gap-3 rounded-md border border-zinc-200 p-3 text-xs leading-5 text-zinc-600">
                <Checkbox
                  checked={accepted}
                  onChange={(event) => setAccepted(event.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I consent to processing my portrait for a virtual try-on preview under policy v1.0, and I understand
                  the result is a simulation, not a real photograph or a guarantee of fit.
                </span>
              </label>
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                {consentActive ? (
                  <Button variant="outline" onClick={() => setStep('upload')}>Continue</Button>
                ) : (
                  <Button
                    disabled={!accepted}
                    loading={consentMutation.isPending}
                    onClick={() => consentMutation.mutate()}
                  >
                    Accept and continue
                  </Button>
                )}
              </div>
            </div>
          ) : step === 'upload' ? (
            <div className="space-y-4">
              {balance < 1 ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
                  <p className="text-sm font-semibold text-amber-900">No try-on credits remaining</p>
                  <p className="mt-1 text-xs leading-5 text-amber-800">
                    Purchase a credit pack to continue. Credits are only deducted after a successful preview.
                  </p>
                  <Link to="/credits" onClick={() => onOpenChange(false)} className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-amber-900 underline underline-offset-4">
                    Visit the credit shop
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ) : null}

              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex w-full flex-col items-center justify-center rounded-lg border border-dashed border-zinc-300 bg-zinc-50 px-6 py-10 text-center hover:border-zinc-400"
              >
                {preview ? (
                  <img src={preview} alt="Selected portrait preview" className="h-48 w-48 rounded-md object-cover" />
                ) : (
                  <>
                    <div className="flex h-11 w-11 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-500">
                      <ImagePlus className="h-5 w-5" />
                    </div>
                    <p className="mt-3 text-sm font-medium text-zinc-900">Choose a portrait</p>
                    <p className="mt-1 text-xs text-zinc-500">JPEG, PNG, or WebP · up to 8MB · front-facing, good light</p>
                  </>
                )}
              </button>
              {file ? (
                <div className="flex items-center justify-between rounded-md border border-zinc-200 p-3 text-xs">
                  <span className="truncate text-zinc-600">{file.name}</span>
                  <button type="button" className="text-zinc-500 underline underline-offset-4" onClick={() => fileRef.current?.click()}>
                    Change
                  </button>
                </div>
              ) : null}
              {showDemoHelpers() ? (
                <div data-demo-helper="true" className="rounded-md border border-zinc-200 bg-zinc-50 p-3 text-[11px] leading-5 text-zinc-500">
                  <span className="font-medium text-zinc-700">Demo hook:</span> In the default mock AI mode, name the file
                  with “fail” to simulate a provider error, or “timeout” to simulate a timeout. The credit balance will
                  remain unchanged.
                </div>
              ) : null}
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
                <Button variant="ghost" onClick={() => setStep('consent')}>Back to privacy</Button>
                <Button
                  disabled={!file || balance < 1}
                  loading={generateMutation.isPending}
                  onClick={() => generateMutation.mutate()}
                >
                  <Camera className="h-4 w-4" />
                  Generate preview
                </Button>
              </div>
            </div>
          ) : step === 'processing' ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-zinc-200 bg-zinc-50">
                <Loader2 className="h-6 w-6 animate-spin text-zinc-500" />
              </div>
              <h3 className="mt-4 text-sm font-semibold text-zinc-900">{stage.title}</h3>
              <p className="mt-1 max-w-sm text-xs leading-5 text-zinc-500">{stage.description}</p>
              <p className="mt-2 max-w-sm text-[11px] leading-5 text-zinc-400">
                Failures and timeouts are never charged a credit.
              </p>
              <div className="mt-5 flex items-center gap-2 text-[11px] text-zinc-400">
                <Timer className="h-3.5 w-3.5" />
                Secure private session
                <span className="tabular-nums">· {elapsedSeconds}s elapsed</span>
              </div>
            </div>
          ) : step === 'result' && result ? (
            <div className="grid gap-5 sm:grid-cols-[1.1fr_1fr]">
              <div className="overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100">
                {result.outputUrl ? (
                  <img
                    src={result.outputUrl}
                    alt="Generated virtual try-on preview"
                    className="mx-auto h-auto w-auto max-h-[42vh] object-contain sm:max-h-[50vh]"
                  />
                ) : (
                  <div className="flex h-64 items-center justify-center text-xs text-zinc-500">Preview unavailable</div>
                )}
              </div>
              <div>
                <Badge variant="success" className="gap-1"><Check className="h-3 w-3" />Preview generated</Badge>
                <h3 className="mt-3 text-base font-semibold text-zinc-900">{product.name}</h3>
                <dl className="mt-4 space-y-2 text-xs">
                  <div className="flex justify-between border-b border-zinc-100 pb-2"><dt className="text-zinc-500">Credits used</dt><dd className="font-medium text-zinc-900 tabular-nums">1</dd></div>
                  <div className="flex justify-between border-b border-zinc-100 pb-2"><dt className="text-zinc-500">Provider</dt><dd className="text-zinc-700">{result.providerName ?? 'AI provider'}</dd></div>
                  <div className="flex justify-between border-b border-zinc-100 pb-2"><dt className="text-zinc-500">Latency</dt><dd className="text-zinc-700 tabular-nums">{result.latencyMs ?? 0} ms</dd></div>
                  <div className="flex justify-between border-b border-zinc-100 pb-2"><dt className="text-zinc-500">Rendering cost</dt><dd className="text-zinc-700 tabular-nums">{formatNumber(result.estimatedCostVnd)} đ</dd></div>
                </dl>
                <p className="mt-4 text-[11px] leading-5 text-zinc-500">
                  The preview is retained for 7 days. You can delete it now from your account history.
                </p>
                <div className="mt-4 flex flex-col gap-2">
                  <Button variant="outline" onClick={() => { setFile(null); setStep('upload'); }}>
                    <Upload className="h-4 w-4" />
                    Try another photo
                  </Button>
                  <Link
                    to="/account"
                    onClick={() => onOpenChange(false)}
                    className={buttonVariants({ variant: 'secondary', className: 'w-full' })}
                  >
                    Manage try-on history
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-red-200 bg-red-50 p-5">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                <div>
                  <h3 className="text-sm font-semibold text-red-900">Preview not generated</h3>
                  <p className="mt-1 text-xs leading-5 text-red-800">{errorMessage}</p>
                  <p className="mt-2 text-xs font-medium text-red-900">No credit was deducted.</p>
                </div>
              </div>
              <div className="mt-4 flex gap-2">
                <Button variant="outline" onClick={() => { setFile(null); setStep('upload'); }}>Try again</Button>
                <Button variant="ghost" onClick={() => onOpenChange(false)}>Close</Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
