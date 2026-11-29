"use client";

import PeriodReviewCard from "@/components/analytics/PeriodReviewCard";
import DashboardShell from "@/components/dashboard/DashboardShell";
import PerformanceChart from "@/components/dashboard/PerformanceChart";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import { formatMoney, formatNumber, pnlClass } from "@/lib/format";
import { filterControlClassName, metricGridClassName } from "@/lib/responsive";
import { controlClassName } from "@/lib/ui";
import { useAccountsStore } from "@/stores/accounts.store";
import { useAnalyticsStore } from "@/stores/analytics.store";
import {
  Activity,
  BarChart3,
  Gauge,
  HeartPulse,
  LineChart,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type MetricCardProps = {
  label: string;
  value: string;
  caption?: string;
  tone?: string;
  icon: typeof BarChart3;
};

const ALL_ACCOUNTS = "all";

function MetricCard({ label, value, caption, tone, icon: Icon }: MetricCardProps) {
  return (
    <Card className="p-3 sm:p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            {label}
          </p>
          <p
            className={`mt-1.5 break-words text-lg font-semibold tabular-nums sm:text-xl ${
              tone || "text-slate-950 dark:text-white"
            }`}
          >
            {value}
          </p>
        </div>
        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-control bg-primary/15 text-primary">
          <Icon size={14} />
        </div>
      </div>
      {caption ? (
        <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          {caption}
        </p>
      ) : null}
    </Card>
  );
}

function formatFactor(value?: number) {
  if (!value || value <= 0) return "0.00";
  return formatNumber(value, 2);
}

function directionLabel(direction: "long" | "short") {
  return direction === "long" ? "Long positions" : "Short positions";
}

export default function AnalyticsPage() {
  const data = useAnalyticsStore((state) => state.data);
  const isLoading = useAnalyticsStore((state) => state.isLoading);
  const fetchAnalytics = useAnalyticsStore((state) => state.fetchAnalytics);
  const accounts = useAccountsStore((state) => state.accounts);
  const fetchAccounts = useAccountsStore((state) => state.fetchAccounts);
  const [accountFilter, setAccountFilter] = useState(ALL_ACCOUNTS);

  const selectedAccount = useMemo(
    () => accounts.find((account) => account._id === accountFilter) || null,
    [accountFilter, accounts],
  );
  const summary = data?.summary;
  const currency =
    selectedAccount?.accountCurrency || selectedAccount?.currency || data?.currency || "USD";
  const filteredLabel = selectedAccount
    ? selectedAccount.accountName
    : "All accounts";
  const normalizedCurrency =
    data?.currencyMode === "normalized" && accountFilter === ALL_ACCOUNTS;
  const missingFx =
    Boolean(data?.conversionUnavailable) && accountFilter === ALL_ACCOUNTS;

  useEffect(() => {
    fetchAccounts().catch(() => undefined);
  }, [fetchAccounts]);

  useEffect(() => {
    fetchAnalytics(accountFilter === ALL_ACCOUNTS ? null : accountFilter).catch(
      () => undefined,
    );
  }, [accountFilter, fetchAnalytics]);

  const topMetrics = [
    {
      label: "All-time P/L",
      value: formatMoney(summary?.netPnl || 0, currency),
      caption: `${summary?.closedTrades || 0} closed trades`,
      tone: pnlClass(summary?.netPnl || 0),
      icon: LineChart,
    },
    {
      label: "Win rate",
      value: `${formatNumber(summary?.winRate || 0, 1)}%`,
      caption: `${summary?.wins || 0} wins / ${summary?.losses || 0} losses`,
      icon: ShieldCheck,
    },
    {
      label: "Profit factor",
      value: formatFactor(summary?.profitFactor),
      caption: `${formatMoney(summary?.grossProfit || 0, currency)} gross profit`,
      icon: Gauge,
    },
    {
      label: "Recovery factor",
      value: formatFactor(summary?.recoveryFactor),
      caption: `${formatMoney(summary?.maxDrawdown || 0, currency)} max drawdown`,
      icon: Activity,
    },
  ];

  const secondaryMetrics = [
    {
      label: "Total trades",
      value: formatNumber(summary?.trades || 0, 0),
      caption: `${summary?.openTrades || 0} open right now`,
      icon: BarChart3,
    },
    {
      label: "Average RR",
      value: summary?.rrSampleSize === 0 ? "N/A" : formatNumber(summary?.avgRr || 0, 2),
      caption: "Closed and breakeven trades",
      icon: TrendingUp,
    },
    {
      label: "Average risk",
      value: summary?.riskSampleSize === 0 ? "N/A" : `${formatNumber(summary?.avgRisk || 0, 1)}%`,
      caption: "Across logged trades",
      icon: TrendingDown,
    },
    {
      label: "Best session",
      value: summary?.bestSession?.session || "None yet",
      caption: summary?.bestSession
        ? `${formatMoney(summary.bestSession.pnl, currency)} - ${summary.bestSession.winRate}% win`
        : "Add session tags to trades",
      tone: summary?.bestSession ? pnlClass(summary.bestSession.pnl) : undefined,
      icon: Activity,
    },
  ];

  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Analytics"
          title="All-Time Performance"
          description="Review every account together, or filter down to one account when you need a cleaner read."
          actions={
            <label className={filterControlClassName}>
              <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Account filter
              </span>
              <select
                className={`${controlClassName} h-11 text-sm`}
                value={accountFilter}
                onChange={(event) => setAccountFilter(event.target.value)}
                aria-label="Filter analytics by account"
              >
                <option value={ALL_ACCOUNTS}>All accounts</option>
                {accounts.map((account) => (
                  <option key={account._id} value={account._id}>
                    {account.accountName} - {account.accountCurrency || account.currency}
                  </option>
                ))}
              </select>
            </label>
          }
        />

        {normalizedCurrency ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-300/20 dark:bg-amber-300/10 dark:text-amber-200">
            All-account money totals are shown in {data?.reportingCurrency || currency}.
            Closed trades use historical FX where a rate is available.
            {missingFx
              ? ` ${data?.conversionUnavailableCount || 0} trade${data?.conversionUnavailableCount === 1 ? "" : "s"} could not be converted yet.`
              : ""}
          </div>
        ) : null}

        <div className={metricGridClassName}>
          {topMetrics.map((metric) => (
            <MetricCard key={metric.label} {...metric} />
          ))}
        </div>

        <div className={metricGridClassName}>
          {secondaryMetrics.map((metric) => (
            <MetricCard key={metric.label} {...metric} />
          ))}
        </div>

        <PeriodReviewCard />

        <Card className="p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-950 dark:text-white">
                Plan compliance
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                How journaled sessions compared with the plan version in force at
                the time.
              </p>
            </div>
            <ShieldCheck className="text-primary" size={18} />
          </div>
          {data?.planCompliance?.evaluatedJournals ? (
            <div className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/[0.04]">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Evaluated days
                  </p>
                  <p className="mt-1 text-xl font-semibold text-slate-950 dark:text-white">
                    {data.planCompliance.evaluatedJournals}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/[0.04]">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Average score
                  </p>
                  <p className="mt-1 text-xl font-semibold text-slate-950 dark:text-white">
                    {data.planCompliance.averageScore == null
                      ? "n/a"
                      : `${data.planCompliance.averageScore}%`}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/[0.04]">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Followed days
                  </p>
                  <p className="mt-1 text-xl font-semibold text-slate-950 dark:text-white">
                    {data.planCompliance.followedVsViolated.followed.journals}
                  </p>
                </div>
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                {(["followed", "violated"] as const).map((bucket) => {
                  const item = data.planCompliance?.followedVsViolated[bucket];
                  return (
                    <div
                      key={bucket}
                      className="rounded-xl border border-slate-200 p-3 dark:border-white/10"
                    >
                      <p className="font-semibold capitalize text-slate-950 dark:text-white">
                        {bucket} sessions
                      </p>
                      <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                        Win rate {formatNumber(item?.winRate || 0, 1)}% - avg R{" "}
                        {item?.avgRr == null ? "n/a" : formatNumber(item.avgRr, 2)}  - 
                        avg P/L{" "}
                        {item?.avgPnl == null
                          ? "n/a"
                          : formatMoney(item.avgPnl, currency)}
                      </p>
                    </div>
                  );
                })}
              </div>
              {data.planCompliance.mostViolatedRules.length ? (
                <div>
                  <p className="text-sm font-semibold text-slate-950 dark:text-white">
                    Most frequent rule breaks
                  </p>
                  <ul className="mt-2 space-y-1 text-sm text-slate-600 dark:text-slate-300">
                    {data.planCompliance.mostViolatedRules.map((rule) => (
                      <li key={rule.rule}>
                        {rule.rule} - {rule.count}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {data.planCompliance.note ? (
                <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
                  {data.planCompliance.note}
                </p>
              ) : null}
            </div>
          ) : (
            <EmptyState
              icon={ShieldCheck}
              title="No compliance reviews yet"
              body="Run plan compliance from a journal entry to start tracking followed vs violated sessions."
            />
          )}
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-950 dark:text-white">
                Trade reviews
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Emotions and close reasons reported after trades.
              </p>
            </div>
            <HeartPulse className="text-primary" size={18} />
          </div>
          {data?.tradeReviews?.reviewedTrades ? (
            <div className="mt-4 space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/[0.04]">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Reviewed trades
                </p>
                <p className="mt-1 text-xl font-semibold text-slate-950 dark:text-white">
                  {data.tradeReviews.reviewedTrades}
                </p>
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                <div>
                  <p className="text-sm font-semibold text-slate-950 dark:text-white">
                    Most reported emotions
                  </p>
                  {data.tradeReviews.topEmotions.length ? (
                    <ul className="mt-2 space-y-1 text-sm text-slate-600 dark:text-slate-300">
                      {data.tradeReviews.topEmotions.map((item) => (
                        <li key={item.emotion} className="capitalize">
                          {item.emotion} - {item.count}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                      No emotion tags yet.
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-950 dark:text-white">
                    Top close reasons
                  </p>
                  {data.tradeReviews.topCloseReasons.length ? (
                    <ul className="mt-2 space-y-1 text-sm text-slate-600 dark:text-slate-300">
                      {data.tradeReviews.topCloseReasons.map((item) => (
                        <li key={item.reason}>
                          {item.reason.replaceAll("_", " ")} - {item.count}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                      No close reasons yet.
                    </p>
                  )}
                </div>
              </div>
              {data.tradeReviews.note ? (
                <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
                  {data.tradeReviews.note}
                </p>
              ) : null}
            </div>
          ) : (
            <EmptyState
              icon={HeartPulse}
              title="No post-trade reviews yet"
              body="Complete an immediate review after closing a trade to unlock emotion and close-reason insights."
            />
          )}
        </Card>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
              {filteredLabel} - all-time performance
            </p>
            <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
              {formatNumber(summary?.journals || 0, 0)} journaled days
            </p>
          </div>
          <PerformanceChart curve={data?.equityCurve} currency={currency} />
        </div>

        <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
          <Card className="p-4 sm:p-5">
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              Direction edge
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
              {(["long", "short"] as const).map((direction) => {
                const item = data?.byDirection[direction];
                return (
                  <div
                    key={direction}
                    className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/[0.04]"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-bold text-slate-950 dark:text-white">
                        {directionLabel(direction)}
                      </p>
                      <p className={`font-bold ${pnlClass(item?.pnl || 0)}`}>
                        {formatMoney(item?.pnl || 0, currency)}
                      </p>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
                      <div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Trades
                        </p>
                        <p className="font-bold text-slate-950 dark:text-white">
                          {formatNumber(item?.trades || 0, 0)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Win %
                        </p>
                        <p className="font-bold text-slate-950 dark:text-white">
                          {formatNumber(item?.winRate || 0, 1)}%
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Closed
                        </p>
                        <p className="font-bold text-slate-950 dark:text-white">
                          {formatNumber(item?.closedTrades || 0, 0)}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="p-4 sm:p-5">
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              Sessions
            </h2>
            <div className="mt-4 space-y-3">
              {data?.bySession.length ? (
                data.bySession.map((item) => (
                  <StatRow
                    key={item.session}
                    label={item.session}
                    meta={`${item.trades} trades - ${item.winRate}% win`}
                    value={formatMoney(item.pnl, currency)}
                    tone={pnlClass(item.pnl)}
                  />
                ))
              ) : (
                <EmptyState
                  icon={BarChart3}
                  title={isLoading ? "Loading" : "No session data"}
                  body="Tag sessions on trades to rank your best and weakest windows."
                />
              )}
            </div>
          </Card>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-4 sm:p-5">
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              By symbol
            </h2>
            <div className="mt-4 space-y-3">
              {data?.bySymbol.length ? (
                data.bySymbol.map((item) => (
                  <StatRow
                    key={item.symbol}
                    label={item.symbol}
                    meta={`${item.trades} trades - ${item.winRate}% win`}
                    value={formatMoney(item.pnl, currency)}
                    tone={pnlClass(item.pnl)}
                  />
                ))
              ) : (
                <EmptyState
                  icon={BarChart3}
                  title={isLoading ? "Loading" : "No symbol data"}
                  body="Log closed trades to see where the edge actually lives."
                />
              )}
            </div>
          </Card>

          <Card className="p-4 sm:p-5">
            <h2 className="text-lg font-bold text-slate-950 dark:text-white">
              Accounts in this view
            </h2>
            <div className="mt-4 space-y-3">
              {(data?.accounts || []).length ? (
                (accountFilter === ALL_ACCOUNTS
                  ? data?.accounts || []
                  : (data?.accounts || []).filter(
                      (account) => account._id === accountFilter,
                    )
                ).map((account) => (
                  <StatRow
                    key={account._id}
                    label={account.accountName}
                    meta={`${account.broker} - ${account.accountCurrency || account.currency} - ${account.status || "Active"}`}
                    value={`${formatNumber(account.tradesCount || 0, 0)} trades`}
                    tone="text-slate-950 dark:text-white"
                  />
                ))
              ) : (
                <EmptyState
                  icon={BarChart3}
                  title={isLoading ? "Loading" : "No accounts"}
                  body="Create or connect an account to build analytics."
                />
              )}
            </div>
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}

function StatRow({
  label,
  meta,
  value,
  tone,
}: {
  label: string;
  meta: string;
  value: string;
  tone: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl bg-slate-50 px-4 py-3 dark:bg-white/[0.04]">
      <div className="min-w-0">
        <p className="truncate font-bold text-slate-950 dark:text-white">{label}</p>
        <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
          {meta}
        </p>
      </div>
      <p className={`shrink-0 text-right font-bold ${tone}`}>{value}</p>
    </div>
  );
}
