import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Eye, EyeOff, UserPlus } from 'lucide-react';
import { useAuth } from '@/app/auth-provider';
import { ApiError } from '@/lib/api';
import { BRAND } from '@/lib/brand';
import { buildAuthLink, resolvePostAuthPath } from '@/lib/redirect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PhoneOtpModal } from '@/features/auth/phone-otp-modal';
import { useToast } from '@/components/ui/toast';

const schema = z
  .object({
    fullName: z.string().min(2, 'Enter your full name'),
    email: z.string().email('Enter a valid email address'),
    phone: z.string().regex(/^0\d{9}$/, 'Use a 10-digit phone number starting with 0'),
    password: z.string().min(8, 'Use at least 8 characters').max(72),
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

type RegisterForm = z.infer<typeof schema>;

export function RegisterPage() {
  const { user, register: registerUser } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');
  const [otpPhone, setOtpPhone] = useState<string | null>(null);

  const form = useForm<RegisterForm>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: '', email: '', phone: '', password: '', confirmPassword: '' },
  });

  if (user && !otpPhone) {
    return <Navigate to={resolvePostAuthPath(user.role, params.get('redirect'))} replace />;
  }

  const submit = form.handleSubmit(async (values) => {
    setServerError('');
    try {
      await registerUser({
        fullName: values.fullName,
        email: values.email,
        phone: values.phone,
        password: values.password,
      });
      setOtpPhone(values.phone);
      toast({
        title: 'Account created',
        description: 'Verify your phone number to unlock three free try-ons.',
        variant: 'success',
      });
    } catch (error) {
      setServerError(error instanceof ApiError ? error.message : 'Account creation failed. Please try again.');
    }
  });

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-[0.95fr_1.05fr]">
      <div className="relative hidden overflow-hidden bg-zinc-900 lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_20%,#52525b_0%,transparent_40%),radial-gradient(circle_at_20%_85%,#3f3f46_0%,transparent_45%)] opacity-70" />
        <div className="relative flex h-full flex-col justify-between p-12 text-zinc-50">
          <div>
            <p className="text-sm font-semibold tracking-[0.26em]">{BRAND.wordmark}</p>
            <p className="mt-1 text-[9px] font-medium uppercase tracking-[0.32em] text-zinc-400">{BRAND.subtitle}</p>
          </div>
          <div className="max-w-md">
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-zinc-400">Membership</p>
            <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-[-0.03em]">
              Your size, your colours, your fitting room.
            </h1>
            <p className="mt-5 text-sm leading-7 text-zinc-400">
              Create an account for order history, private try-on sessions, and member pricing as your spend grows.
              Three free previews after phone verification.
            </p>
          </div>
          <div className="space-y-3 border-t border-white/10 pt-6 text-xs text-zinc-400">
            <p className="flex items-center gap-2"><span className="h-1 w-1 rounded-full bg-zinc-500" />Complimentary standard delivery nationwide</p>
            <p className="flex items-center gap-2"><span className="h-1 w-1 rounded-full bg-zinc-500" />7-day return window</p>
            <p className="flex items-center gap-2"><span className="h-1 w-1 rounded-full bg-zinc-500" />Credit deducted only after successful inference</p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-md">
          <Link to="/" className="text-sm font-semibold tracking-[0.24em] text-zinc-900 lg:hidden">{BRAND.wordmark}</Link>
          <div className="mt-8 lg:mt-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-500">New account</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900">Create your account</h2>
            <p className="mt-2 text-sm text-zinc-500">
              Already a member?{' '}
              <Link to={buildAuthLink('/login', params.get('redirect'))} className="font-medium text-zinc-900 underline underline-offset-4">Sign in</Link>
            </p>
          </div>

          <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
            <div>
              <Label htmlFor="fullName">Full name</Label>
              <Input id="fullName" className="mt-2" autoComplete="name" placeholder="Nguyen Minh Anh" {...form.register('fullName')} />
              {form.formState.errors.fullName ? <p className="mt-1 text-xs text-red-600">{form.formState.errors.fullName.message}</p> : null}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="email">Email</Label>
                <Input id="email" className="mt-2" autoComplete="email" placeholder="you@example.com" {...form.register('email')} />
                {form.formState.errors.email ? <p className="mt-1 text-xs text-red-600">{form.formState.errors.email.message}</p> : null}
              </div>
              <div>
                <Label htmlFor="phone">Phone</Label>
                <Input id="phone" className="mt-2" inputMode="tel" autoComplete="tel" placeholder="0901234567" {...form.register('phone')} />
                {form.formState.errors.phone ? <p className="mt-1 text-xs text-red-600">{form.formState.errors.phone.message}</p> : null}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="password">Password</Label>
                <div className="relative mt-2">
                  <Input id="password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" className="pr-10" {...form.register('password')} />
                  <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label="Toggle password visibility" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-zinc-400 hover:text-zinc-700">
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {form.formState.errors.password ? <p className="mt-1 text-xs text-red-600">{form.formState.errors.password.message}</p> : null}
              </div>
              <div>
                <Label htmlFor="confirmPassword">Confirm password</Label>
                <Input id="confirmPassword" type={showPassword ? 'text' : 'password'} autoComplete="new-password" className="mt-2" {...form.register('confirmPassword')} />
                {form.formState.errors.confirmPassword ? <p className="mt-1 text-xs text-red-600">{form.formState.errors.confirmPassword.message}</p> : null}
              </div>
            </div>
            {serverError ? <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs leading-5 text-red-800">{serverError}</div> : null}
            <Button type="submit" className="w-full" loading={form.formState.isSubmitting}>
              <UserPlus className="h-4 w-4" />
              Create account
            </Button>
            <p className="text-[10px] leading-5 text-zinc-400">
              By creating an account you agree to the privacy policy. Portrait images are never shared and are purged
              on withdrawal or expiry.
            </p>
          </form>

          <div className="mt-6 flex items-center justify-between text-[11px] text-zinc-500">
            <Link to="/" className="inline-flex items-center gap-1 hover:text-zinc-900">
              <ArrowRight className="h-3.5 w-3.5 rotate-180" />
              Back to store
            </Link>
            <Link to="/track" className="hover:text-zinc-900">Track an order</Link>
          </div>
        </div>
      </div>

      <PhoneOtpModal
        open={Boolean(otpPhone)}
        onOpenChange={(open) => {
          if (!open) {
            setOtpPhone(null);
            navigate(resolvePostAuthPath(user?.role ?? 'CUSTOMER', params.get('redirect')), { replace: true });
          }
        }}
        phone={otpPhone ?? ''}
        onVerified={() => navigate(resolvePostAuthPath(user?.role ?? 'CUSTOMER', params.get('redirect')), { replace: true })}
      />
    </div>
  );
}
