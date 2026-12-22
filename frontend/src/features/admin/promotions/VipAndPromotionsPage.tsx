import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgePercent, Info, Plus, Save, Tag } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { formatDateTime, formatPercent, formatVnd, humanize } from '@/lib/format';
import { toDateTimeLocalValue, toIsoString } from '@/features/admin/admin-utils';
import { useAuth } from '@/app/auth-provider';
import { useToast } from '@/components/ui/toast';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingState } from '@/components/shared/loading-state';
import { StatusBadge } from '@/components/shared/status-badge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { VipTier, VipTierConfig } from '@/types';

const TIER_ORDER: VipTier[] = ['STANDARD', 'SILVER', 'GOLD', 'DIAMOND'];

const tierBadgeVariant: Record<VipTier, 'neutral' | 'info' | 'warning' | 'dark'> = {
  STANDARD: 'neutral',
  SILVER: 'info',
  GOLD: 'warning',
  DIAMOND: 'dark',
};

type TierDraft = { tier: VipTier; minSpendVnd: string; discountPercent: string };

type PromotionFormState = {
  code: string;
  name: string;
  discountPercent: string;
  startsAt: string;
  endsAt: string;
};

function orderTiers(tiers: VipTierConfig[]) {
  return [...tiers].sort((left, right) => TIER_ORDER.indexOf(left.tier) - TIER_ORDER.indexOf(right.tier));
}

function toTierDrafts(tiers: VipTierConfig[]): TierDraft[] {
  return orderTiers(tiers).map((tier) => ({
    tier: tier.tier,
    minSpendVnd: String(tier.minSpendVnd),
    discountPercent: String(tier.discountPercent),
  }));
}

function emptyPromotionForm(): PromotionFormState {
  const start = new Date();
  const end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);
  return {
    code: '',
    name: '',
    discountPercent: '10',
    startsAt: toDateTimeLocalValue(start),
    endsAt: toDateTimeLocalValue(end),
  };
}

export function VipAndPromotionsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [promotionForm, setPromotionForm] = useState<PromotionFormState>(emptyPromotionForm);
  const [promotionErrors, setPromotionErrors] = useState<Record<string, string>>({});
  const [promotionError, setPromotionError] = useState<string | null>(null);
  const [tierDrafts, setTierDrafts] = useState<TierDraft[]>([]);
  const [tierError, setTierError] = useState<string | null>(null);

  const canEditTiers = user?.role === 'MANAGER' || user?.role === 'ADMIN';

  const promotionsQuery = useQuery({
    queryKey: ['admin', 'promotions'],
    queryFn: api.admin.promotions.list,
  });

  const vipQuery = useQuery({
    queryKey: ['admin', 'vip-tiers'],
    queryFn: api.admin.vipTiers.list,
  });

  useEffect(() => {
    if (vipQuery.data) setTierDrafts(toTierDrafts(vipQuery.data));
  }, [vipQuery.data]);

  useEffect(() => {
    if (!createOpen) return;
    setPromotionForm(emptyPromotionForm());
    setPromotionErrors({});
    setPromotionError(null);
  }, [createOpen]);

  const createPromotionMutation = useMutation({
    mutationFn: (input: {
      code: string;
      name: string;
      discountPercent: number;
      startsAt: string;
      endsAt: string;
    }) => api.admin.promotions.create(input),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'promotions'] });
      void queryClient.invalidateQueries({ queryKey: ['promotions'] });
      setCreateOpen(false);
      toast({
        title: 'Promotion created',
        description:
          created.status === 'ACTIVE'
            ? `${created.code} is active immediately at checkout.`
            : `${created.code} was submitted for manager approval.`,
        variant: 'success',
      });
    },
    onError: (error: Error) => {
      const message = error instanceof ApiError ? error.message : 'The promotion could not be created. Please try again.';
      setPromotionError(message);
      toast({ title: 'Promotion not created', description: message, variant: 'error' });
    },
  });

  const tierMutation = useMutation({
    mutationFn: (tiers: VipTierConfig[]) => api.admin.vipTiers.update(tiers),
    onSuccess: (updated) => {
      queryClient.setQueryData(['admin', 'vip-tiers'], updated);
      setTierError(null);
      toast({ title: 'VIP tiers saved', description: 'Checkout discounts now use the updated thresholds.', variant: 'success' });
    },
    onError: (error: Error) => {
      const message = error instanceof ApiError ? error.message : 'The VIP tiers could not be saved. Please try again.';
      setTierError(message);
      toast({ title: 'VIP tiers not saved', description: message, variant: 'error' });
    },
  });

  const savedTiers = vipQuery.data ?? [];
  const tiersDirty = tierDrafts.some((draft) => {
    const saved = savedTiers.find((tier) => tier.tier === draft.tier);
    return (
      !saved ||
      saved.minSpendVnd !== Number(draft.minSpendVnd) ||
      saved.discountPercent !== Number(draft.discountPercent)
    );
  });

  const updateTierDraft = (tier: VipTier, patch: Partial<TierDraft>) => {
    setTierDrafts((current) =>
      current.map((draft) => (draft.tier === tier ? { ...draft, ...patch } : draft)),
    );
    setTierError(null);
  };

  const handleResetTiers = () => {
    if (vipQuery.data) setTierDrafts(toTierDrafts(vipQuery.data));
    setTierError(null);
  };

  const handleSaveTiers = () => {
    if (tierDrafts.length === 0) return;
    const next: VipTierConfig[] = [];
    for (const draft of tierDrafts) {
      const minSpend = Number(draft.minSpendVnd);
      const discount = Number(draft.discountPercent);
      if (!draft.minSpendVnd.trim() || !Number.isInteger(minSpend) || minSpend < 0) {
        setTierError('Each tier needs a whole minimum spend of 0 or more.');
        return;
      }
      if (!draft.discountPercent.trim() || !Number.isInteger(discount) || discount < 0 || discount > 50) {
        setTierError('Tier discounts must be whole percentages between 0 and 50.');
        return;
      }
      next.push({ tier: draft.tier, minSpendVnd: minSpend, discountPercent: discount });
    }

    const ordered = orderTiers(next);
    for (let index = 1; index < ordered.length; index += 1) {
      if (ordered[index].minSpendVnd < ordered[index - 1].minSpendVnd) {
        setTierError('Minimum spend must increase from STANDARD through DIAMOND.');
        return;
      }
    }

    setTierError(null);
    tierMutation.mutate(ordered);
  };

  const handleCreatePromotion = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    const code = promotionForm.code.trim().toUpperCase();
    const name = promotionForm.name.trim();
    const discount = Number(promotionForm.discountPercent);
    const startIso = toIsoString(promotionForm.startsAt);
    const endIso = toIsoString(promotionForm.endsAt);

    if (!code) nextErrors.code = 'Promotion code is required.';
    else if (!/^[A-Z0-9][A-Z0-9_-]{1,39}$/.test(code)) {
      nextErrors.code = 'Use 2 to 40 uppercase letters, numbers, hyphens, or underscores.';
    }
    if (!name) nextErrors.name = 'Promotion name is required.';
    if (!promotionForm.discountPercent.trim() || !Number.isInteger(discount) || discount < 1 || discount > 90) {
      nextErrors.discountPercent = 'Enter a whole percentage between 1 and 90.';
    }
    if (!startIso) nextErrors.startsAt = 'Choose a valid start time.';
    if (!endIso) nextErrors.endsAt = 'Choose a valid end time.';
    if (startIso && endIso && new Date(endIso).getTime() <= new Date(startIso).getTime()) {
      nextErrors.endsAt = 'End time must be after the start time.';
    }

    setPromotionErrors(nextErrors);
    setPromotionError(null);
    if (Object.keys(nextErrors).length > 0 || !startIso || !endIso) return;

    createPromotionMutation.mutate({
      code,
      name,
      discountPercent: discount,
      startsAt: startIso,
      endsAt: endIso,
    });
  };

  const promotions = promotionsQuery.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Commerce"
        title="VIP tiers and promotions"
        description="Configure checkout discounts by loyalty tier and publish promotional codes for the storefront."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Create promotion
          </Button>
        }
      />

      <div className="flex gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-3 text-[11px] leading-5 text-zinc-600">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400" strokeWidth={1.7} />
        <p>
          Managers and admins activate a promotion immediately. STAFF submissions are saved as pending approval.
          Activating a promotion sets any other active promotion to inactive, so only one code applies at checkout.
        </p>
      </div>

      <Card>
        <CardHeader className="flex-row items-start justify-between gap-3 border-b border-zinc-100">
          <div>
            <CardTitle>Promotions</CardTitle>
            <CardDescription>Discount codes and their active windows.</CardDescription>
          </div>
          <p className="shrink-0 text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400 tabular-nums">
            {promotionsQuery.isLoading ? 'Loading' : `${promotions.length} codes`}
          </p>
        </CardHeader>

        {promotionsQuery.isLoading ? (
          <LoadingState label="Loading promotions" />
        ) : promotionsQuery.isError ? (
          <div className="p-5">
            <ErrorState
              title="Promotions could not load"
              description="Check the API connection and try again."
              onRetry={() => promotionsQuery.refetch()}
            />
          </div>
        ) : promotions.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={BadgePercent}
              title="No promotions yet"
              description="Create a discount code to start promoting the collection."
              action={
                <Button onClick={() => setCreateOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Create promotion
                </Button>
              }
            />
          </div>
        ) : (
          <Table className="min-w-205">
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead className="text-right">Discount</TableHead>
                <TableHead>Window</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {promotions.map((promotion) => (
                <TableRow key={promotion.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Tag className="h-3.5 w-3.5 text-zinc-400" />
                      <span className="font-mono text-xs font-medium text-zinc-900">{promotion.code}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-sm text-zinc-900">{promotion.name}</TableCell>
                  <TableCell className="text-right text-sm font-medium text-zinc-900 tabular-nums">
                    {formatPercent(promotion.discountPercent)}
                  </TableCell>
                  <TableCell>
                    <p className="text-[11px] text-zinc-600">From {formatDateTime(promotion.startsAt)}</p>
                    <p className="mt-0.5 text-[11px] text-zinc-500">To {formatDateTime(promotion.endsAt)}</p>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={promotion.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <Card>
        <CardHeader className="flex-row items-start justify-between gap-3 border-b border-zinc-100">
          <div>
            <CardTitle>VIP tiers</CardTitle>
            <CardDescription>
              Minimum lifetime spend and the checkout discount granted at each tier.
            </CardDescription>
          </div>
          {canEditTiers ? (
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleResetTiers}
                disabled={!tiersDirty || tierMutation.isPending}
              >
                Reset
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleSaveTiers}
                loading={tierMutation.isPending}
                disabled={!tiersDirty}
              >
                <Save className="h-3.5 w-3.5" />
                Save tiers
              </Button>
            </div>
          ) : (
            <Badge variant="neutral">Read-only</Badge>
          )}
        </CardHeader>

        <CardContent className="p-5">
          {vipQuery.isLoading ? (
            <LoadingState label="Loading VIP tiers" />
          ) : vipQuery.isError ? (
            <ErrorState
              title="VIP tiers could not load"
              description="Check the API connection and try again."
              onRetry={() => vipQuery.refetch()}
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {tierDrafts.map((draft) => (
                <div key={draft.tier} className="rounded-lg border border-zinc-200 p-4">
                  <div className="flex items-center justify-between">
                    <Badge variant={tierBadgeVariant[draft.tier]}>{humanize(draft.tier)}</Badge>
                    <span className="text-[10px] uppercase tracking-widest text-zinc-400">
                      Tier {TIER_ORDER.indexOf(draft.tier) + 1}
                    </span>
                  </div>
                  <div className="mt-4 space-y-3">
                    <div>
                      <Label htmlFor={`tier-spend-${draft.tier}`}>Minimum spend (VND)</Label>
                      <Input
                        id={`tier-spend-${draft.tier}`}
                        type="number"
                        min={0}
                        step={100000}
                        className="mt-1.5 text-right tabular-nums"
                        value={draft.minSpendVnd}
                        onChange={(event) => updateTierDraft(draft.tier, { minSpendVnd: event.target.value })}
                        disabled={!canEditTiers}
                      />
                      <p className="mt-1 text-[10px] text-zinc-500 tabular-nums">
                        {formatVnd(Number(draft.minSpendVnd) || 0)}
                      </p>
                    </div>
                    <div>
                      <Label htmlFor={`tier-discount-${draft.tier}`}>Discount (%)</Label>
                      <Input
                        id={`tier-discount-${draft.tier}`}
                        type="number"
                        min={0}
                        max={50}
                        step={1}
                        className="mt-1.5 text-right tabular-nums"
                        value={draft.discountPercent}
                        onChange={(event) =>
                          updateTierDraft(draft.tier, { discountPercent: event.target.value })
                        }
                        disabled={!canEditTiers}
                      />
                      <p className="mt-1 text-[10px] text-zinc-500 tabular-nums">
                        {formatPercent(Number(draft.discountPercent) || 0)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tierError ? <p className="mt-3 text-[11px] text-red-600">{tierError}</p> : null}
          <p className="mt-3 text-[11px] leading-5 text-zinc-500">
            Tier discounts apply automatically at checkout based on lifetime spend. Managers and admins can edit the
            thresholds; STAFF accounts can review them but not save changes.
          </p>
        </CardContent>
      </Card>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create promotion</DialogTitle>
            <DialogDescription>
              Percentage discounts apply at checkout within the start and end window.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreatePromotion}>
            <div className="space-y-4 px-5 pb-5">
              {promotionError ? (
                <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {promotionError}
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="promotion-code">Code</Label>
                  <Input
                    id="promotion-code"
                    className="mt-1.5 font-mono uppercase"
                    value={promotionForm.code}
                    onChange={(event) =>
                      setPromotionForm((current) => ({ ...current, code: event.target.value.toUpperCase() }))
                    }
                    placeholder="AUTUMN15"
                    autoComplete="off"
                  />
                  {promotionErrors.code ? (
                    <p className="mt-1 text-[11px] text-red-600">{promotionErrors.code}</p>
                  ) : null}
                </div>
                <div>
                  <Label htmlFor="promotion-name">Name</Label>
                  <Input
                    id="promotion-name"
                    className="mt-1.5"
                    value={promotionForm.name}
                    onChange={(event) =>
                      setPromotionForm((current) => ({ ...current, name: event.target.value }))
                    }
                    placeholder="Autumn 15%"
                    autoComplete="off"
                  />
                  {promotionErrors.name ? (
                    <p className="mt-1 text-[11px] text-red-600">{promotionErrors.name}</p>
                  ) : null}
                </div>
              </div>

              <div>
                <Label htmlFor="promotion-discount">Discount (%)</Label>
                <Input
                  id="promotion-discount"
                  type="number"
                  min={1}
                  max={90}
                  step={1}
                  className="mt-1.5 tabular-nums"
                  value={promotionForm.discountPercent}
                  onChange={(event) =>
                    setPromotionForm((current) => ({ ...current, discountPercent: event.target.value }))
                  }
                />
                {promotionErrors.discountPercent ? (
                  <p className="mt-1 text-[11px] text-red-600">{promotionErrors.discountPercent}</p>
                ) : (
                  <p className="mt-1 text-[11px] text-zinc-500">Whole percentage between 1 and 90.</p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="promotion-start">Starts at</Label>
                  <Input
                    id="promotion-start"
                    type="datetime-local"
                    className="mt-1.5"
                    value={promotionForm.startsAt}
                    onChange={(event) =>
                      setPromotionForm((current) => ({ ...current, startsAt: event.target.value }))
                    }
                  />
                  {promotionErrors.startsAt ? (
                    <p className="mt-1 text-[11px] text-red-600">{promotionErrors.startsAt}</p>
                  ) : null}
                </div>
                <div>
                  <Label htmlFor="promotion-end">Ends at</Label>
                  <Input
                    id="promotion-end"
                    type="datetime-local"
                    className="mt-1.5"
                    value={promotionForm.endsAt}
                    onChange={(event) =>
                      setPromotionForm((current) => ({ ...current, endsAt: event.target.value }))
                    }
                  />
                  {promotionErrors.endsAt ? (
                    <p className="mt-1 text-[11px] text-red-600">{promotionErrors.endsAt}</p>
                  ) : null}
                </div>
              </div>

              <p className="text-[11px] leading-5 text-zinc-500">
                {canEditTiers
                  ? 'Your account activates promotions immediately. Any other active promotion becomes inactive.'
                  : 'Your account submits promotions for manager approval before activation.'}
              </p>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                disabled={createPromotionMutation.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" loading={createPromotionMutation.isPending}>
                Create promotion
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
