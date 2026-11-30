import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { LucideIcon } from 'lucide-react';
import {
  AlertTriangle,
  Boxes,
  CircleDollarSign,
  CreditCard,
  Download,
  PackageCheck,
  Percent,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { api } from '@/lib/api';
import { formatDate, formatNumber, formatPercent, formatVnd } from '@/lib/format';
import { useAuth } from '@/app/auth-provider';
import { BRAND } from '@/lib/brand';
import { formatTurnover } from '@/features/admin/admin-utils';
import { PageHeader } from '@/components/shared/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingState } from '@/components/shared/loading-state';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { ReportSummary } from '@/types';

const windows = [7, 30, 90] as const;
type WindowDays = (typeof windows)[number];

function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value: string;
  hint: string;
  icon: LucideIcon;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-zinc-500">{label}</p>
          <Icon className="h-4 w-4 shrink-0 text-zinc-400" strokeWidth={1.6} />
        </div>
        <p className="mt-2 text-xl font-semibold tracking-tight text-zinc-900 tabular-nums">{value}</p>
        <p className="mt-1 text-[11px] leading-5 text-zinc-500">{hint}</p>
      </CardContent>
    </Card>
  );
}

function MetricCell({ label, value, tone }: { label: string; value: string; tone?: 'alert' }) {
  return (
    <div>
      <p className="text-[9px] font-medium uppercase tracking-[0.12em] text-zinc-500">{label}</p>
      <p
        className={
          tone === 'alert'
            ? 'mt-0.5 text-sm font-semibold text-red-700 tabular-nums'
            : 'mt-0.5 text-sm font-semibold text-zinc-900 tabular-nums'
        }
      >
        {value}
      </p>
    </div>
  );
}

function AiEconomicsCard({ summary }: { summary: ReportSummary }) {
  const threshold = summary.aiCostThresholdPercent || 40;
  const thresholdAmount = Math.round((summary.creditRevenueVnd * threshold) / 100);
  const excess = Math.max(0, summary.aiCostVnd - thresholdAmount);
  const headroom = Math.max(0, thresholdAmount - summary.aiCostVnd);
  const guardrailBreached = summary.aiCostAlert || (summary.creditRevenueVnd === 0 && summary.aiCostVnd > 0);

  if (guardrailBreached) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50/70 p-5">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
          <div className="flex gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-red-200 bg-white text-red-700">
              <AlertTriangle className="h-5 w-5" strokeWidth={1.7} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="danger">Action required</Badge>
                <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-red-700">AI unit economics</p>
              </div>
              <h2 className="mt-2 text-base font-semibold tracking-tight text-zinc-900">
                AI cost is above the {formatPercent(threshold)} effective credit revenue threshold
              </h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-zinc-700">
                Virtual try-on generation cost reached {formatVnd(summary.aiCostVnd)} against{' '}
                {formatVnd(summary.creditRevenueVnd)} of effective credit revenue (
                {formatPercent(summary.aiCostRatioPercent)}). Every additional session widens the gap, so reduce
                offer exposure or revisit the AI spend cap.
              </p>
            </div>
          </div>
          <div className="grid shrink-0 grid-cols-3 gap-4 rounded-md border border-red-200 bg-white/80 px-4 py-3 xl:min-w-87.5">
            <MetricCell label="AI cost" value={formatVnd(summary.aiCostVnd)} />
            <MetricCell label={`Threshold · ${formatPercent(threshold)}`} value={formatVnd(thresholdAmount)} />
            <MetricCell label="Over by" value={formatVnd(excess)} tone="alert" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <Card>
      <CardContent className="flex flex-col gap-5 p-5 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-emerald-100 bg-emerald-50 text-emerald-700">
            <ShieldCheck className="h-5 w-5" strokeWidth={1.7} />
          </div>
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-zinc-500">AI unit economics</p>
            <p className="mt-1 text-sm font-semibold text-zinc-900">
              Within the {formatPercent(threshold)} effective credit revenue threshold
            </p>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-zinc-500">
              {summary.creditRevenueVnd === 0 && summary.aiCostVnd === 0
                ? 'No credit revenue or AI spend was recorded in this window.'
                : `AI cost is ${formatPercent(summary.aiCostRatioPercent)} of effective credit revenue, leaving ${formatVnd(
                    headroom,
                  )} of headroom at the guardrail.`}
            </p>
          </div>
        </div>
        <div className="grid shrink-0 grid-cols-3 gap-4 rounded-md border border-zinc-200 bg-zinc-50 px-4 py-3 xl:min-w-87.5">
          <MetricCell label="AI cost" value={formatVnd(summary.aiCostVnd)} />
          <MetricCell label={`Threshold · ${formatPercent(threshold)}`} value={formatVnd(thresholdAmount)} />
          <MetricCell label="Headroom" value={formatVnd(headroom)} />
        </div>
      </CardContent>
    </Card>
  );
}

export function AnalyticsReportPage() {
  const { user } = useAuth();
  const [days, setDays] = useState<WindowDays>(30);

  const canView = user?.role === 'MANAGER' || user?.role === 'ADMIN';

  const reportQuery = useQuery({
    queryKey: ['admin', 'reports', 'summary', days],
    queryFn: () => api.admin.reports.summary(days),
    enabled: canView,
  });

  const selectDays = (value: string) => {
    const parsed = Number(value);
    if (parsed === 7 || parsed === 30 || parsed === 90) setDays(parsed);
  };

  const summary = reportQuery.data;
  const peak = summary ? Math.max(0, ...summary.dailyRevenue.map((point) => point.revenueVnd)) : 0;

  const kpis = summary
    ? [
        {
          label: 'Revenue',
          value: formatVnd(summary.revenueVnd),
          hint: `${formatDate(summary.from)} to ${formatDate(summary.to)}`,
          icon: Wallet,
        },
        {
          label: 'Credit revenue',
          value: formatVnd(summary.creditRevenueVnd),
          hint: 'Prepaid credit packs and plans',
          icon: CreditCard,
        },
        {
          label: 'Paid orders',
          value: formatNumber(summary.paidOrders),
          hint: `${formatNumber(summary.cancelledOrders)} cancelled orders`,
          icon: ShoppingCart,
        },
        {
          label: 'Units sold',
          value: formatNumber(summary.unitsSold),
          hint: 'Paid units across the window',
          icon: PackageCheck,
        },
        {
          label: 'Inventory turnover',
          value: `${formatTurnover(summary.inventoryTurnover)}x`,
          hint: 'Units sold over stock on hand',
          icon: TrendingUp,
        },
        {
          label: 'Stock on hand',
          value: formatNumber(summary.stockOnHand),
          hint: 'Physical units on hand across variants',
          icon: Boxes,
        },
        {
          label: 'Try-on sessions',
          value: formatNumber(summary.tryOnSessions),
          hint: 'AI fitting room sessions',
          icon: Sparkles,
        },
        {
          label: 'Try-on success rate',
          value: formatPercent(summary.tryOnSuccessRatePercent),
          hint: 'Succeeded over all sessions',
          icon: Percent,
        },
        {
          label: 'AI cost',
          value: formatVnd(summary.aiCostVnd),
          hint: `${formatPercent(summary.aiCostRatioPercent)} of credit revenue`,
          icon: CircleDollarSign,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Analytics"
        title="Business overview"
        description="Revenue, fulfilment, inventory, and AI unit economics for the selected window."
        actions={
          canView ? (
            <>
              <Tabs value={String(days)} onValueChange={selectDays}>
                <TabsList className="bg-white">
                  {windows.map((option) => (
                    <TabsTrigger key={option} value={String(option)}>
                      {option} days
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
              <a
                href={api.admin.reports.exportUrl(days)}
                download={`${BRAND.slug}-report-${days}-days.csv`}
                className={buttonVariants({ variant: 'outline', size: 'sm' })}
              >
                <Download className="h-4 w-4" />
                Export CSV
              </a>
            </>
          ) : undefined
        }
      />

      {!canView ? (
        <EmptyState
          icon={ShieldCheck}
          title="Manager access required"
          description="This report includes margin, inventory, and AI cost data. Sign in with a manager or admin account to view it."
        />
      ) : reportQuery.isLoading ? (
        <LoadingState label="Loading the report" />
      ) : reportQuery.isError ? (
        <ErrorState
          title="The report could not load"
          description="Check the API connection and try again."
          onRetry={() => reportQuery.refetch()}
        />
      ) : summary ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {kpis.map((kpi) => (
              <KpiCard key={kpi.label} {...kpi} />
            ))}
          </div>

          <AiEconomicsCard summary={summary} />

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
            <Card className="min-w-0">
              <CardHeader className="flex-row items-start justify-between gap-4">
                <div>
                  <CardTitle>Daily revenue</CardTitle>
                  <CardDescription>Paid revenue by day across the selected window.</CardDescription>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[9px] font-medium uppercase tracking-[0.12em] text-zinc-400">Window total</p>
                  <p className="mt-0.5 text-sm font-semibold text-zinc-900 tabular-nums">
                    {formatVnd(summary.revenueVnd)}
                  </p>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between gap-4 text-[10px] font-medium uppercase tracking-widest text-zinc-400">
                  <span>{formatDate(summary.from)}</span>
                  <span className="text-zinc-500 tabular-nums">Peak {formatVnd(peak)}</span>
                  <span>{formatDate(summary.to)}</span>
                </div>

                <div
                  role="img"
                  aria-label={`Daily paid revenue from ${formatDate(summary.from)} to ${formatDate(summary.to)}`}
                  className="mt-4 flex h-52 items-end gap-0.5 overflow-x-auto pb-1"
                >
                  {summary.dailyRevenue.map((point) => {
                    const height =
                      peak === 0 ? 0 : Math.max(2, Math.round((point.revenueVnd / peak) * 100));
                    return (
                      <div
                        key={point.date}
                        className="group flex h-full min-w-1.25 flex-1 items-end"
                        title={`${formatDate(point.date)}: ${formatVnd(point.revenueVnd)} from ${formatNumber(
                          point.orders,
                        )} paid orders`}
                      >
                        <div
                          className={
                            point.revenueVnd > 0
                              ? 'w-full rounded-t-xs bg-zinc-800 transition-colors group-hover:bg-zinc-950'
                              : 'w-full rounded-t-xs bg-zinc-200'
                          }
                          style={{ height: point.revenueVnd > 0 ? `${height}%` : '2px' }}
                        />
                      </div>
                    );
                  })}
                </div>

                <p className="mt-3 text-[11px] leading-5 text-zinc-500">
                  {peak === 0
                    ? 'No paid revenue was recorded in this window.'
                    : 'Each bar is one day. Hover a bar for its revenue and paid order count.'}
                </p>
              </CardContent>
            </Card>

            <Card className="min-w-0">
              <CardHeader>
                <CardTitle>Top products</CardTitle>
                <CardDescription>Ranked by paid units in the window.</CardDescription>
              </CardHeader>
              <CardContent className="px-0 pb-0">
                {summary.topProducts.length === 0 ? (
                  <EmptyState
                    icon={PackageCheck}
                    title="No paid units yet"
                    description="Top products appear once orders are paid in this window."
                    className="mx-5 mb-5 border-0 bg-transparent py-8"
                  />
                ) : (
                  <Table className="min-w-80">
                    <TableHeader>
                      <TableRow>
                        <TableHead className="pl-5">Product</TableHead>
                        <TableHead className="text-right">Units</TableHead>
                        <TableHead className="pr-5 text-right">Revenue</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {summary.topProducts.map((product, index) => (
                        <TableRow key={`${product.name}-${index}`}>
                          <TableCell className="pl-5">
                            <p className="max-w-47.5 truncate text-sm text-zinc-900" title={product.name}>
                              {product.name}
                            </p>
                          </TableCell>
                          <TableCell className="text-right text-sm text-zinc-700 tabular-nums">
                            {formatNumber(product.units)}
                          </TableCell>
                          <TableCell className="pr-5 text-right text-sm font-medium text-zinc-900 tabular-nums">
                            {formatVnd(product.revenueVnd)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
