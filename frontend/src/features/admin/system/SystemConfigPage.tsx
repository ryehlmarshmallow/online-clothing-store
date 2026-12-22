import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RotateCcw, Save, ShieldAlert, SlidersHorizontal } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { formatDateTime, humanize } from '@/lib/format';
import { useAuth } from '@/app/auth-provider';
import { useToast } from '@/components/ui/toast';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingState } from '@/components/shared/loading-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { SystemConfig } from '@/types';

const GROUP_ORDER = [
  'Operating hours and stock holds',
  'AI try-on guardrails',
  'Returns',
  'Other settings',
];

const SETTING_LABELS: Record<string, string> = {
  operating_hours_start: 'Opening time',
  operating_hours_end: 'Closing time',
  reservation_hold_minutes: 'Reservation hold',
  ai_timeout_seconds: 'AI provider timeout',
  ai_monthly_spend_cap_vnd: 'Monthly AI spend cap',
  return_window_days: 'Return window',
};

const SETTING_DESCRIPTIONS: Record<string, string> = {
  operating_hours_start: 'Daily opening time used when calculating stock holds and reservation expiry.',
  operating_hours_end: 'Daily closing time used when calculating stock holds and reservation expiry.',
  reservation_hold_minutes: 'Operating minutes a NEW order keeps its stock reserved before expiry.',
  ai_timeout_seconds: 'Maximum wait for an AI try-on provider response before the session times out.',
  ai_monthly_spend_cap_vnd: 'Monthly AI cost guardrail in VND for virtual try-on generation.',
  return_window_days: 'Return intake window after an order is completed and delivered.',
};

const NUMERIC_KEYS = new Set([
  'reservation_hold_minutes',
  'ai_timeout_seconds',
  'ai_monthly_spend_cap_vnd',
  'return_window_days',
]);

function groupForKey(key: string) {
  if (key.startsWith('operating_hours') || key === 'reservation_hold_minutes') {
    return 'Operating hours and stock holds';
  }
  if (key.startsWith('ai_')) return 'AI try-on guardrails';
  if (key.startsWith('return_')) return 'Returns';
  return 'Other settings';
}

function validateValue(key: string, value: string) {
  const trimmed = value.trim();
  if (!trimmed) return 'A value is required.';
  if (key === 'operating_hours_start' || key === 'operating_hours_end') {
    return /^([01]\d|2[0-3]):[0-5]\d$/.test(trimmed) ? null : 'Use 24-hour HH:MM, for example 09:00.';
  }
  if (NUMERIC_KEYS.has(key)) {
    const parsed = Number(trimmed);
    if (!Number.isInteger(parsed) || parsed < 0) return 'Enter a whole number of 0 or more.';
  }
  return null;
}

function draftsFrom(configs: SystemConfig[]) {
  return Object.fromEntries(configs.map((config) => [config.configKey, config.configValue]));
}

export function SystemConfigPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const canManage = user?.role === 'ADMIN';

  const configsQuery = useQuery({
    queryKey: ['admin', 'configs'],
    queryFn: api.admin.configs.list,
    enabled: canManage,
  });

  useEffect(() => {
    if (!configsQuery.data) return;
    setDrafts(draftsFrom(configsQuery.data));
  }, [configsQuery.data]);

  const configs = useMemo(() => configsQuery.data ?? [], [configsQuery.data]);

  const grouped = useMemo(() => {
    const map = new Map<string, SystemConfig[]>();
    configs.forEach((config) => {
      const group = groupForKey(config.configKey);
      const items = map.get(group) ?? [];
      items.push(config);
      map.set(group, items);
    });
    return GROUP_ORDER.flatMap((group) => {
      const items = map.get(group);
      return items ? [{ group, items }] : [];
    });
  }, [configs]);

  const dirtyKeys = useMemo(
    () =>
      configs
        .filter((config) => (drafts[config.configKey] ?? config.configValue) !== config.configValue)
        .map((config) => config.configKey),
    [configs, drafts],
  );

  const saveMutation = useMutation({
    mutationFn: (input: { configKey: string; configValue: string }[]) => api.admin.configs.update(input),
    onSuccess: (updated) => {
      queryClient.setQueryData(['admin', 'configs'], updated);
      setErrors({});
      setFormError(null);
      toast({
        title: 'Settings saved',
        description: 'Operational configuration now uses the updated values.',
        variant: 'success',
      });
    },
    onError: (error: Error) => {
      const message = error instanceof ApiError ? error.message : 'The settings could not be saved. Please try again.';
      setFormError(message);
      toast({ title: 'Settings not saved', description: message, variant: 'error' });
    },
  });

  const resetDrafts = () => {
    if (configsQuery.data) setDrafts(draftsFrom(configsQuery.data));
    setErrors({});
    setFormError(null);
  };

  const handleSave = () => {
    const nextErrors: Record<string, string> = {};
    configs.forEach((config) => {
      const error = validateValue(config.configKey, drafts[config.configKey] ?? config.configValue);
      if (error) nextErrors[config.configKey] = error;
    });

    const opening = (drafts.operating_hours_start ?? '').trim();
    const closing = (drafts.operating_hours_end ?? '').trim();
    if (
      !nextErrors.operating_hours_start &&
      !nextErrors.operating_hours_end &&
      opening &&
      closing &&
      closing <= opening
    ) {
      nextErrors.operating_hours_end = 'Closing time must be later than opening time.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setFormError('Fix the highlighted settings before saving.');
      return;
    }

    setFormError(null);
    saveMutation.mutate(
      configs.map((config) => ({
        configKey: config.configKey,
        configValue: (drafts[config.configKey] ?? config.configValue).trim(),
      })),
    );
  };

  if (!canManage) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Governance"
          title="System settings"
          description="Operating hours, stock holds, and AI guardrails for the storefront."
        />
        <EmptyState
          icon={ShieldAlert}
          title="Admin access required"
          description="Only administrators can read or change system configuration. Ask an admin for access."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Governance"
        title="System settings"
        description="Operating hours, stock holds, and AI guardrails. Changes apply to new requests as soon as they are saved."
        actions={
          <>
            <Button
              variant="outline"
              onClick={resetDrafts}
              disabled={dirtyKeys.length === 0 || saveMutation.isPending}
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </Button>
            <Button
              onClick={handleSave}
              loading={saveMutation.isPending}
              disabled={configs.length === 0 || dirtyKeys.length === 0}
            >
              <Save className="h-4 w-4" />
              Save changes{dirtyKeys.length > 0 ? ` (${dirtyKeys.length})` : ''}
            </Button>
          </>
        }
      />

      {formError ? (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {formError}
        </div>
      ) : null}

      {configsQuery.isLoading ? (
        <LoadingState label="Loading system settings" />
      ) : configsQuery.isError ? (
        <ErrorState
          title="Settings could not load"
          description="Check the API connection and try again."
          onRetry={() => configsQuery.refetch()}
        />
      ) : configs.length === 0 ? (
        <EmptyState
          icon={SlidersHorizontal}
          title="No configuration keys"
          description="The backend has not published any system settings yet."
        />
      ) : (
        <div className="space-y-4">
          {grouped.map(({ group, items }) => (
            <Card key={group}>
              <CardHeader className="flex-row items-start justify-between gap-3 border-b border-zinc-100">
                <div>
                  <CardTitle>{group}</CardTitle>
                  <CardDescription>Stored as key and value pairs and applied server-side.</CardDescription>
                </div>
                <Badge variant="neutral" className="tabular-nums">
                  {items.length} keys
                </Badge>
              </CardHeader>

              <Table className="min-w-195">
                <TableHeader>
                  <TableRow>
                    <TableHead>Setting</TableHead>
                    <TableHead className="w-75">Value</TableHead>
                    <TableHead className="w-45">Updated</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((config) => {
                    const value = drafts[config.configKey] ?? config.configValue;
                    const error = errors[config.configKey];
                    const numeric = NUMERIC_KEYS.has(config.configKey);
                    const changed = value !== config.configValue;
                    const label = SETTING_LABELS[config.configKey] ?? humanize(config.configKey);
                    const description =
                      config.description ??
                      SETTING_DESCRIPTIONS[config.configKey] ??
                      'Operational setting for the storefront.';

                    return (
                      <TableRow key={config.configKey}>
                        <TableCell className="align-top">
                          <p className="text-sm font-medium text-zinc-900">{label}</p>
                          <p className="mt-0.5 font-mono text-[11px] text-zinc-500">{config.configKey}</p>
                          <p className="mt-1 max-w-md text-[11px] leading-5 text-zinc-500">{description}</p>
                        </TableCell>
                        <TableCell className="align-top">
                          <Label htmlFor={`config-${config.configKey}`} className="sr-only">
                            {label}
                          </Label>
                          <Input
                            id={`config-${config.configKey}`}
                            type={numeric ? 'number' : 'text'}
                            min={numeric ? 0 : undefined}
                            step={numeric ? 1 : undefined}
                            inputMode={numeric ? 'numeric' : undefined}
                            className={numeric ? 'font-mono text-xs tabular-nums' : 'font-mono text-xs'}
                            value={value}
                            onChange={(event) => {
                              const nextValue = event.target.value;
                              setDrafts((current) => ({ ...current, [config.configKey]: nextValue }));
                              setErrors((current) => {
                                if (!current[config.configKey]) return current;
                                const next = { ...current };
                                delete next[config.configKey];
                                return next;
                              });
                            }}
                            aria-invalid={Boolean(error)}
                          />
                          {error ? (
                            <p className="mt-1 text-[11px] text-red-600">{error}</p>
                          ) : changed ? (
                            <p className="mt-1 text-[11px] text-amber-700">Unsaved change</p>
                          ) : numeric ? (
                            <p className="mt-1 text-[11px] text-zinc-500">Whole number.</p>
                          ) : null}
                        </TableCell>
                        <TableCell className="align-top whitespace-nowrap text-[11px] text-zinc-500">
                          {formatDateTime(config.updatedAt)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
