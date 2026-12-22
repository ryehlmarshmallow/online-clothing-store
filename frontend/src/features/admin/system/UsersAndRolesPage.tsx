import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Coins, Search, ShieldAlert, ShieldCheck, Users } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { formatDate, formatVnd, humanize } from '@/lib/format';
import { initials } from '@/lib/utils';
import { useAuth } from '@/app/auth-provider';
import { useToast } from '@/components/ui/toast';
import { PageHeader } from '@/components/shared/page-header';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingState } from '@/components/shared/loading-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { Role, User, VipTier } from '@/types';

const ROLES: Role[] = ['CUSTOMER', 'STAFF', 'MANAGER', 'ADMIN'];

const roleVariant: Record<Role, 'neutral' | 'warning' | 'info' | 'dark'> = {
  CUSTOMER: 'neutral',
  STAFF: 'warning',
  MANAGER: 'info',
  ADMIN: 'dark',
};

const vipVariant: Record<VipTier, 'neutral' | 'info' | 'warning' | 'dark'> = {
  STANDARD: 'neutral',
  SILVER: 'info',
  GOLD: 'warning',
  DIAMOND: 'dark',
};

export function UsersAndRolesPage() {
  const { user, refresh } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [pending, setPending] = useState<{ user: User; role: Role } | null>(null);
  const [creditTarget, setCreditTarget] = useState<User | null>(null);
  const [creditDelta, setCreditDelta] = useState('');
  const [creditJustification, setCreditJustification] = useState('');

  const canManage = user?.role === 'ADMIN';

  const usersQuery = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: api.admin.users.list,
    enabled: canManage,
  });

  const roleMutation = useMutation({
    mutationFn: ({ target, role }: { target: User; role: Role }) =>
      api.admin.users.updateRole(target.id, role),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      void queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      setPending(null);
      if (user?.id === updated.id) void refresh();
      toast({
        title: 'Role updated',
        description: `${updated.fullName} is now ${humanize(updated.role)}.`,
        variant: 'success',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Role could not be changed',
        description: error instanceof ApiError ? error.message : 'Please try again.',
        variant: 'error',
      });
    },
  });

  const creditMutation = useMutation({
    mutationFn: () =>
      api.admin.credits.adjust({
        userId: creditTarget?.id ?? '',
        creditsDelta: Number(creditDelta),
        justification: creditJustification.trim(),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'approvals'] });
      void queryClient.invalidateQueries({ queryKey: ['credits'] });
      toast({
        title: 'Credit adjustment submitted',
        description: 'A manager must approve it in the approval queue before credits change.',
        variant: 'success',
      });
      setCreditTarget(null);
      setCreditDelta('');
      setCreditJustification('');
    },
    onError: (error: Error) => {
      toast({
        title: 'Adjustment could not be submitted',
        description: error instanceof ApiError ? error.message : 'Please try again.',
        variant: 'error',
      });
    },
  });

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    const accounts = usersQuery.data ?? [];
    if (!term) return accounts;
    return accounts.filter((account) =>
      [account.fullName, account.email, account.phone].some((value) => value.toLowerCase().includes(term)),
    );
  }, [usersQuery.data, search]);

  if (!canManage) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Governance"
          title="Users and roles"
          description="Manage back-office access for staff, managers, and administrators."
        />
        <EmptyState
          icon={ShieldAlert}
          title="Admin access required"
          description="Only administrators can list accounts or change roles. Ask an admin if you need access adjusted."
        />
      </div>
    );
  }

  const isSelf = pending?.user.id === user?.id;
  const removingOwnAdmin = Boolean(isSelf && pending && pending.role !== 'ADMIN');
  const confirmDescription = pending
    ? removingOwnAdmin
      ? 'You are removing your own admin access. You will immediately lose the users and system settings screens.'
      : `Change ${pending.user.fullName} from ${humanize(pending.user.role)} to ${humanize(pending.role)}? Back-office access changes immediately.`
    : '';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Governance"
        title="Users and roles"
        description="Manage customer, staff, manager, and admin access. Role changes apply immediately and are visible on the next request."
      />

      <Card>
        <div className="flex flex-col gap-3 border-b border-zinc-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, email, or phone"
              className="pl-9"
              aria-label="Search users"
            />
          </div>
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400 tabular-nums">
            {usersQuery.isLoading ? 'Loading accounts' : `${filteredUsers.length} accounts`}
          </p>
        </div>

        {usersQuery.isLoading ? (
          <LoadingState label="Loading accounts" />
        ) : usersQuery.isError ? (
          <div className="p-5">
            <ErrorState
              title="Accounts could not load"
              description="Check the API connection and try again."
              onRetry={() => usersQuery.refetch()}
            />
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={Users}
              title={search ? 'No accounts match that search' : 'No accounts yet'}
              description={
                search
                  ? 'Try a different name, email address, or phone number.'
                  : 'Customer and staff accounts will appear here as they register.'
              }
            />
          </div>
        ) : (
          <Table className="min-w-255">
            <TableHeader>
              <TableRow>
                <TableHead>Account</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>VIP tier</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead>Credits</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredUsers.map((account) => {
                const isCurrentUser = account.id === user?.id;
                return (
                  <TableRow key={account.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-[11px] font-semibold text-zinc-600">
                          {initials(account.fullName)}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-sm font-medium text-zinc-900">{account.fullName}</p>
                            {isCurrentUser ? (
                              <span className="rounded-full border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.08em] text-zinc-500">
                                You
                              </span>
                            ) : null}
                            {!account.active ? <Badge variant="danger">Inactive</Badge> : null}
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-zinc-500">{account.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <p className="text-xs text-zinc-700 tabular-nums">{account.phone}</p>
                      <div className="mt-1">
                        {account.phoneVerified ? (
                          <Badge variant="success">
                            <ShieldCheck className="h-3 w-3" />
                            Verified
                          </Badge>
                        ) : (
                          <Badge variant="neutral">Unverified</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={roleVariant[account.role]}>{humanize(account.role)}</Badge>
                      <div className="mt-1.5">
                        <Select
                          value={pending?.user.id === account.id ? pending.role : account.role}
                          onChange={(event) => {
                            const nextRole = event.target.value as Role;
                            setPending(nextRole === account.role ? null : { user: account, role: nextRole });
                          }}
                          className="h-8 w-33 text-xs"
                          aria-label={`Role for ${account.fullName}`}
                          disabled={roleMutation.isPending}
                        >
                          {ROLES.map((role) => (
                            <option key={role} value={role}>
                              {humanize(role)}
                            </option>
                          ))}
                        </Select>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={vipVariant[account.vipTier]}>{humanize(account.vipTier)}</Badge>
                      <p className="mt-1 text-[11px] text-zinc-500 tabular-nums">
                        {formatVnd(account.cumulativeSpendVnd)} lifetime
                      </p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-zinc-500">
                      {formatDate(account.createdAt)}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCreditTarget(account)}
                        title="Request a manager-approved try-on credit adjustment"
                      >
                        <Coins className="h-3.5 w-3.5" />
                        Adjust
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>

      <Dialog
        open={creditTarget !== null}
        onOpenChange={(open) => {
          if (!open) setCreditTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Request a credit adjustment</DialogTitle>
            <DialogDescription>
              {creditTarget ? `${creditTarget.fullName} · ${creditTarget.email}. The request enters the manager approval queue before the ledger changes.` : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 px-5 pb-6">
            <div>
              <Label htmlFor="credit-delta">Credit change</Label>
              <Input
                id="credit-delta"
                className="mt-2 tabular-nums"
                inputMode="numeric"
                placeholder="e.g. 5 or -2"
                value={creditDelta}
                onChange={(event) => setCreditDelta(event.target.value.replace(/[^0-9-]/g, ''))}
              />
              <p className="mt-1 text-[10px] leading-5 text-zinc-400">Use a positive number to add credits, negative to deduct. Zero is rejected.</p>
            </div>
            <div>
              <Label htmlFor="credit-justification">Justification</Label>
              <Textarea
                id="credit-justification"
                className="mt-2"
                placeholder="Why does this account need an adjustment?"
                value={creditJustification}
                onChange={(event) => setCreditJustification(event.target.value)}
              />
            </div>
            <DialogFooter className="px-0 pb-0">
              <Button variant="outline" onClick={() => setCreditTarget(null)}>Cancel</Button>
              <Button
                loading={creditMutation.isPending}
                disabled={!Number.isInteger(Number(creditDelta)) || Number(creditDelta) === 0 || creditJustification.trim().length < 4}
                onClick={() => creditMutation.mutate()}
              >
                Submit for approval
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={pending !== null}
        title={removingOwnAdmin ? 'Remove your own admin access?' : 'Change account role?'}
        description={confirmDescription}
        confirmLabel={removingOwnAdmin ? 'Remove my access' : 'Change role'}
        destructive={removingOwnAdmin}
        loading={roleMutation.isPending}
        onConfirm={() => {
          if (pending) roleMutation.mutate({ target: pending.user, role: pending.role });
        }}
        onOpenChange={(open) => {
          if (!open) setPending(null);
        }}
      />
    </div>
  );
}
