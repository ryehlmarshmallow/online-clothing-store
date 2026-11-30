import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, Smartphone } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/app/auth-provider';
import { showDemoHelpers } from '@/lib/demo-mode';
import { useToast } from '@/components/ui/toast';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function PhoneOtpModal({
  open,
  onOpenChange,
  phone,
  onVerified,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  phone: string;
  onVerified?: () => void;
}) {
  const { refresh } = useAuth();
  const { toast } = useToast();
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) {
      setSent(false);
      setCode('');
      setDevCode(null);
      setError('');
    }
  }, [open]);

  const sendMutation = useMutation({
    mutationFn: () => api.auth.sendOtp(phone),
    onSuccess: (result) => {
      setSent(true);
      setDevCode(result.devOtpCode);
      setError('');
      toast({
        title: 'Verification code sent',
        description: result.devOtpCode && showDemoHelpers()
          ? `Mock provider code: ${result.devOtpCode}`
          : 'Check the SMS message on your phone.',
        variant: 'info',
      });
    },
    onError: (error: unknown) => {
      setError(error instanceof ApiError ? error.message : 'Could not send the verification code.');
    },
  });

  const verifyMutation = useMutation({
    mutationFn: () => api.auth.verifyOtp(phone, code),
    onSuccess: async (result) => {
      if (!result.verified) {
        setError('The code could not be verified.');
        return;
      }
      await refresh();
      toast({
        title: 'Phone verified',
        description: result.freeTryOnsGranted > 0
          ? `${result.freeTryOnsGranted} free try-on credits were added to your account.`
          : 'Your phone number is now verified.',
        variant: 'success',
      });
      onVerified?.();
      onOpenChange(false);
    },
    onError: (error: unknown) => {
      setError(error instanceof ApiError ? error.message : 'The code could not be verified.');
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mb-1 flex h-10 w-10 items-center justify-center rounded-full border border-zinc-200 bg-zinc-50">
            <Smartphone className="h-5 w-5 text-zinc-600" />
          </div>
          <DialogTitle>Verify your phone</DialogTitle>
          <DialogDescription>
            We will send a six-digit code to {phone}. Verification unlocks private try-on sessions and three free credits.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 px-5 pb-6">
          <div>
            <Label htmlFor="otp-code">Verification code</Label>
            <Input
              id="otp-code"
              className="mt-2 text-center font-mono text-lg tracking-[0.4em]"
              inputMode="numeric"
              maxLength={6}
              placeholder="000000"
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          </div>
          {devCode && showDemoHelpers() ? (
            <div data-demo-helper="true" className="rounded-md border border-sky-200 bg-sky-50 p-3 text-xs leading-5 text-sky-900">
              Mock SMS provider code: <span className="font-mono font-semibold">{devCode}</span>
              <br />
              The universal demo code 123456 is also accepted while the mock provider is active.
            </div>
          ) : null}
          {error ? <p className="text-xs text-red-600">{error}</p> : null}
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => sendMutation.mutate()} loading={sendMutation.isPending}>
              {sent ? 'Resend code' : 'Send code'}
            </Button>
            <Button
              disabled={code.length !== 6 || !sent}
              loading={verifyMutation.isPending}
              onClick={() => verifyMutation.mutate()}
            >
              <CheckCircle2 className="h-4 w-4" />
              Verify
            </Button>
          </div>
          <p className="text-[10px] leading-5 text-zinc-400">
            Codes expire after five minutes. Requesting a new code invalidates the previous one.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
