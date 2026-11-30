import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Eye, EyeOff, LockKeyhole } from 'lucide-react';
import { useAuth } from '@/app/auth-provider';
import { ApiError } from '@/lib/api';
import { BRAND } from '@/lib/brand';
import { showDemoHelpers } from '@/lib/demo-mode';
import { buildAuthLink, resolvePostAuthPath } from '@/lib/redirect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const schema = z.object({
  email: z.string().min(1, 'Enter your email or phone'),
  password: z.string().min(1, 'Enter your password'),
});
type LoginForm = z.infer<typeof schema>;

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');

  const form = useForm<LoginForm>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });

  if (user) {
    return <Navigate to={resolvePostAuthPath(user.role, params.get('redirect'))} replace />;
  }

  const submit = form.handleSubmit(async (values) => {
    setServerError('');
    try {
      const loggedIn = await login(values);
      navigate(resolvePostAuthPath(loggedIn.role, params.get('redirect')), { replace: true });
    } catch (error) {
      setServerError(error instanceof ApiError ? error.message : 'Sign in failed. Please try again.');
    }
  });

  const fillDemo = (email: string) => {
    form.setValue('email', email);
    form.setValue('password', 'Demo@12345');
  };

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-[1.05fr_0.95fr]">
      <div className="relative hidden overflow-hidden bg-zinc-900 lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,#3f3f46_0%,transparent_45%),radial-gradient(circle_at_80%_80%,#52525b_0%,transparent_40%)] opacity-70" />
        <div className="relative flex h-full flex-col justify-between p-12 text-zinc-50">
          <div>
            <p className="text-sm font-semibold tracking-[0.26em]">{BRAND.wordmark}</p>
            <p className="mt-1 text-[9px] font-medium uppercase tracking-[0.32em] text-zinc-400">{BRAND.subtitle}</p>
          </div>
          <div className="max-w-md">
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-zinc-400">Private fitting room</p>
            <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-[-0.03em]">
              A considered wardrobe, with a fitting room that comes to you.
            </h1>
            <p className="mt-5 text-sm leading-7 text-zinc-400">
              Sign in to keep your bag across devices, track orders, manage try-on images, and spend credits only when
              a preview succeeds.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-4 border-t border-white/10 pt-6">
            <div><p className="text-lg font-semibold">7 days</p><p className="mt-1 text-[10px] uppercase tracking-[0.12em] text-zinc-400">Return window</p></div>
            <div><p className="text-lg font-semibold">24 hours</p><p className="mt-1 text-[10px] uppercase tracking-[0.12em] text-zinc-400">Portrait retention</p></div>
            <div><p className="text-lg font-semibold">0 credits</p><p className="mt-1 text-[10px] uppercase tracking-[0.12em] text-zinc-400">On failed try-ons</p></div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-sm">
          <Link to="/" className="text-sm font-semibold tracking-[0.24em] text-zinc-900 lg:hidden">{BRAND.wordmark}</Link>
          <div className="mt-8 lg:mt-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-zinc-500">Welcome back</p>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900">Sign in to your account</h2>
            <p className="mt-2 text-sm text-zinc-500">
              New here?{' '}
              <Link to={buildAuthLink('/register', params.get('redirect'))} className="font-medium text-zinc-900 underline underline-offset-4">Create an account</Link>
            </p>
          </div>

          <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
            <div>
              <Label htmlFor="email">Email or phone</Label>
              <Input id="email" className="mt-2" autoComplete="username" placeholder="name@example.com" {...form.register('email')} />
              {form.formState.errors.email ? <p className="mt-1 text-xs text-red-600">{form.formState.errors.email.message}</p> : null}
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <div className="relative mt-2">
                <Input id="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Your password" className="pr-10" {...form.register('password')} />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-zinc-400 hover:text-zinc-700"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {form.formState.errors.password ? <p className="mt-1 text-xs text-red-600">{form.formState.errors.password.message}</p> : null}
            </div>
            {serverError ? (
              <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs leading-5 text-red-800">{serverError}</div>
            ) : null}
            <Button type="submit" className="w-full" loading={form.formState.isSubmitting}>
              <LockKeyhole className="h-4 w-4" />
              Sign in
            </Button>
          </form>

          {showDemoHelpers() ? (
            <div data-demo-helper="true" className="mt-8 rounded-lg border border-zinc-200 bg-white p-4">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">Demo accounts · password Demo@12345</p>
              <div className="mt-3 grid gap-2">
                {[
                  { label: 'Customer', email: 'customer@store.local' },
                  { label: 'Staff', email: 'staff@store.local' },
                  { label: 'Manager', email: 'manager@store.local' },
                  { label: 'Admin', email: 'admin@store.local' },
                ].map((account) => (
                  <button
                    key={account.email}
                    type="button"
                    onClick={() => fillDemo(account.email)}
                    className="flex items-center justify-between rounded-md border border-zinc-100 px-2.5 py-2 text-left text-xs hover:border-zinc-300"
                  >
                    <span className="font-medium text-zinc-700">{account.label}</span>
                    <span className="text-zinc-400">{account.email}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="mt-6 flex items-center justify-between text-[11px] text-zinc-500">
            <Link to="/" className="inline-flex items-center gap-1 hover:text-zinc-900">
              <ArrowRight className="h-3.5 w-3.5 rotate-180" />
              Back to store
            </Link>
            <span>Support {BRAND.supportHours}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
