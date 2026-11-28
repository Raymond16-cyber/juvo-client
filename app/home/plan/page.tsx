"use client";

import DashboardShell from "@/components/dashboard/DashboardShell";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import { getSelectedAccount, getTradableAccounts } from "@/lib/account";
import { getApiErrorMessage } from "@/lib/axios";
import { controlClassName, textareaClassName } from "@/lib/ui";
import { useAccountsStore } from "@/stores/accounts.store";
import { useNoticeStore } from "@/stores/notice.store";
import { useTradingPlanStore } from "@/stores/trading-plan.store";
import {
  CreateTradingPlanPayload,
  TradingPlan,
  TradingPlanRule,
  TradingPlanRuleCategory,
  TradingSessionName,
} from "@/types/trading-plan.types";
import {
  ClipboardList,
  History,
  Plus,
  ShieldCheck,
  ToggleLeft,
  ToggleRight,
  Trash2,
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

const SESSIONS: TradingSessionName[] = [
  "Asian",
  "Sydney",
  "Tokyo",
  "London",
  "New York",
];

const CATEGORIES: TradingPlanRuleCategory[] = [
  "Risk",
  "Strategy",
  "Sessions",
  "Behaviour",
  "Commitment",
  "General",
];

const emptyForm: CreateTradingPlanPayload = {
  name: "My Trading Plan",
  tradingAccount: "",
  strategyLabel: "",
  maxRiskPerTrade: 1,
  maxDailyTrades: 5,
  maxDailyLoss: 2,
  maxWeeklyLoss: 5,
  maxMonthlyLoss: 10,
  maxConsecutiveLosses: 2,
  minimumRR: 2,
  allowedSessions: ["London", "New York"],
  entryTimeframe: "",
  analysisTimeframe: "",
  notes: "",
  rules: [],
};

const emptyRule: TradingPlanRule = {
  title: "",
  description: "",
  category: "Behaviour",
  kind: "rule",
  enabled: true,
};

function accountId(plan: TradingPlan) {
  return typeof plan.tradingAccount === "object"
    ? plan.tradingAccount._id
    : plan.tradingAccount;
}

function accountLabel(plan: TradingPlan) {
  if (typeof plan.tradingAccount === "object") {
    return plan.tradingAccount.accountName || "Trading account";
  }
  return "Trading account";
}

function groupRules(rules: TradingPlanRule[] = []) {
  const groups: Record<string, TradingPlanRule[]> = {};
  for (const category of CATEGORIES) groups[category] = [];
  for (const rule of rules) {
    const category = CATEGORIES.includes(rule.category)
      ? rule.category
      : "General";
    groups[category].push(rule);
  }
  return groups;
}

export default function TradingPlanPage() {
  const plans = useTradingPlanStore((state) => state.plans);
  const versions = useTradingPlanStore((state) => state.versions);
  const isLoading = useTradingPlanStore((state) => state.isLoading);
  const fetchPlans = useTradingPlanStore((state) => state.fetchPlans);
  const fetchVersions = useTradingPlanStore((state) => state.fetchVersions);
  const createPlan = useTradingPlanStore((state) => state.createPlan);
  const updatePlan = useTradingPlanStore((state) => state.updatePlan);
  const addRule = useTradingPlanStore((state) => state.addRule);
  const updateRule = useTradingPlanStore((state) => state.updateRule);
  const removeRule = useTradingPlanStore((state) => state.removeRule);
  const accounts = useAccountsStore((state) => state.accounts);
  const selectedAccountId = useAccountsStore((state) => state.selectedAccountId);
  const fetchAccounts = useAccountsStore((state) => state.fetchAccounts);
  const showNotice = useNoticeStore((state) => state.showNotice);

  const [form, setForm] = useState(emptyForm);
  const [ruleForm, setRuleForm] = useState(emptyRule);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    fetchAccounts().catch(() => undefined);
    fetchPlans({ status: "Active" }).catch(() => undefined);
  }, [fetchAccounts, fetchPlans]);

  const tradableAccounts = useMemo(
    () => getTradableAccounts(accounts),
    [accounts],
  );
  const selectedAccount = getSelectedAccount(accounts, selectedAccountId);
  const activePlan = useMemo(() => {
    if (!plans.length) return null;
    if (selectedAccount) {
      return (
        plans.find((plan) => accountId(plan) === selectedAccount._id) ||
        plans[0]
      );
    }
    return plans[0];
  }, [plans, selectedAccount]);

  useEffect(() => {
    if (!form.tradingAccount && (selectedAccount || tradableAccounts[0])) {
      setForm((current) => ({
        ...current,
        tradingAccount:
          selectedAccount?._id || tradableAccounts[0]?._id || "",
      }));
    }
  }, [form.tradingAccount, selectedAccount, tradableAccounts]);

  useEffect(() => {
    if (activePlan?._id) {
      fetchVersions(activePlan._id).catch(() => undefined);
    }
  }, [activePlan?._id, fetchVersions]);

  const grouped = groupRules(activePlan?.rules || []);

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await createPlan({
        ...form,
        tradingAccount:
          form.tradingAccount ||
          selectedAccount?._id ||
          tradableAccounts[0]?._id ||
          "",
      });
      showNotice({
        tone: "info",
        title: "Trading plan created",
        body: "Your active plan is ready for compliance checks and Juvo AI suggestions.",
      });
      setForm((current) => ({ ...emptyForm, tradingAccount: current.tradingAccount }));
    } catch (createError) {
      setError(
        getApiErrorMessage(createError, "Unable to create trading plan."),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateCore = async () => {
    if (!activePlan) return;
    setSaving(true);
    setError(null);
    try {
      await updatePlan(activePlan._id, {
        name: form.name || activePlan.name,
        strategyLabel: form.strategyLabel,
        maxRiskPerTrade: form.maxRiskPerTrade,
        maxDailyTrades: form.maxDailyTrades,
        maxDailyLoss: form.maxDailyLoss,
        maxWeeklyLoss: form.maxWeeklyLoss,
        maxMonthlyLoss: form.maxMonthlyLoss,
        maxConsecutiveLosses: form.maxConsecutiveLosses,
        minimumRR: form.minimumRR,
        allowedSessions: form.allowedSessions,
        entryTimeframe: form.entryTimeframe,
        analysisTimeframe: form.analysisTimeframe,
        notes: form.notes,
        changeSummary: "Updated core plan settings",
      });
      showNotice({
        tone: "info",
        title: "Plan updated",
        body: "A new plan version was created so historical trades keep their original rules.",
      });
    } catch (updateError) {
      setError(
        getApiErrorMessage(updateError, "Unable to update trading plan."),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAddRule = async (event: FormEvent) => {
    event.preventDefault();
    if (!activePlan) return;
    setSaving(true);
    setError(null);
    try {
      await addRule(activePlan._id, {
        ...ruleForm,
        kind: ruleForm.category === "Commitment" ? "commitment" : "rule",
      });
      setRuleForm(emptyRule);
      showNotice({
        tone: "info",
        title: "Rule added",
        body: "Your plan version now includes the new rule or commitment.",
      });
    } catch (ruleError) {
      setError(getApiErrorMessage(ruleError, "Unable to add rule."));
    } finally {
      setSaving(false);
    }
  };

  const toggleRule = async (rule: TradingPlanRule) => {
    if (!activePlan || !rule._id) return;
    try {
      await updateRule(activePlan._id, rule._id, { enabled: !rule.enabled });
    } catch (toggleError) {
      setError(getApiErrorMessage(toggleError, "Unable to update rule."));
    }
  };

  const deleteRule = async (rule: TradingPlanRule) => {
    if (!activePlan || !rule._id) return;
    if (!window.confirm(`Remove "${rule.title}" from your plan?`)) return;
    try {
      await removeRule(activePlan._id, rule._id);
    } catch (deleteError) {
      setError(getApiErrorMessage(deleteError, "Unable to remove rule."));
    }
  };

  useEffect(() => {
    if (!activePlan) return;
    setForm({
      name: activePlan.name,
      tradingAccount: accountId(activePlan),
      strategyLabel: activePlan.strategyLabel || "",
      maxRiskPerTrade: activePlan.maxRiskPerTrade ?? null,
      maxDailyTrades: activePlan.maxDailyTrades ?? null,
      maxDailyLoss: activePlan.maxDailyLoss ?? null,
      maxWeeklyLoss: activePlan.maxWeeklyLoss ?? null,
      maxMonthlyLoss: activePlan.maxMonthlyLoss ?? null,
      maxConsecutiveLosses: activePlan.maxConsecutiveLosses ?? null,
      minimumRR: activePlan.minimumRR ?? null,
      allowedSessions: activePlan.allowedSessions || [],
      entryTimeframe: activePlan.entryTimeframe || "",
      analysisTimeframe: activePlan.analysisTimeframe || "",
      notes: activePlan.notes || "",
      rules: activePlan.rules || [],
    });
  }, [activePlan]);

  return (
    <DashboardShell>
      <div className="space-y-5">
        <PageHeader
          eyebrow="Discipline"
          title="Trading plan"
          description="Define the rules and personal commitments Juvo uses for AI suggestions, journal compliance, and behavioural analytics."
          actions={
            activePlan ? (
              <Button
                type="button"
                variant="secondary"
                className="h-10 px-3 text-sm"
                onClick={() => setShowHistory((value) => !value)}
              >
                <History size={15} />
                {showHistory ? "Hide versions" : "Version history"}
              </Button>
            ) : null
          }
        />

        {error ? (
          <p className="text-sm text-rose-700 dark:text-rose-300">{error}</p>
        ) : null}

        {!activePlan ? (
          <Card className="p-4 sm:p-5">
            {isLoading ? (
              <EmptyState
                title="Loading plan"
                body="Checking for an active trading plan on your accounts."
              />
            ) : (
              <>
                <EmptyState
                  icon={ShieldCheck}
                  title="No active trading plan yet"
                  body="Start with a partial plan. You can add risk limits, strategy rules, sessions, and commitments over time."
                />
                <form onSubmit={handleCreate} className="mt-4 grid gap-3 sm:grid-cols-2">
                  <label className="sm:col-span-2">
                    <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Plan name
                    </span>
                    <input
                      className={controlClassName}
                      value={form.name}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          name: event.target.value,
                        }))
                      }
                      required
                    />
                  </label>
                  <label>
                    <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Trading account
                    </span>
                    <select
                      className={controlClassName}
                      value={form.tradingAccount}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          tradingAccount: event.target.value,
                        }))
                      }
                      required
                    >
                      <option value="">Select account</option>
                      {tradableAccounts.map((account) => (
                        <option key={account._id} value={account._id}>
                          {account.accountName}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Strategy label
                    </span>
                    <input
                      className={controlClassName}
                      placeholder="SMC, ICT, custom..."
                      value={form.strategyLabel || ""}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          strategyLabel: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <label>
                    <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Risk per trade %
                    </span>
                    <input
                      type="number"
                      step="0.1"
                      className={controlClassName}
                      value={form.maxRiskPerTrade ?? ""}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          maxRiskPerTrade:
                            event.target.value === ""
                              ? null
                              : Number(event.target.value),
                        }))
                      }
                    />
                  </label>
                  <label>
                    <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Max trades / day
                    </span>
                    <input
                      type="number"
                      className={controlClassName}
                      value={form.maxDailyTrades ?? ""}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          maxDailyTrades:
                            event.target.value === ""
                              ? null
                              : Number(event.target.value),
                        }))
                      }
                    />
                  </label>
                  <div className="sm:col-span-2">
                    <Button type="submit" disabled={saving}>
                      <Plus size={15} />
                      {saving ? "Creating..." : "Create trading plan"}
                    </Button>
                  </div>
                </form>
              </>
            )}
          </Card>
        ) : (
          <>
            <Card className="p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
                    Active plan - v{activePlan.version || 1}
                  </p>
                  <h2 className="mt-1 text-xl font-semibold text-slate-950 dark:text-white">
                    {activePlan.name}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    {accountLabel(activePlan)} - effective{" "}
                    {new Date(activePlan.validFrom).toLocaleString()}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                  {(activePlan.rules || []).filter((rule) => rule.enabled !== false)
                    .length}{" "}
                  active rules
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {(
                  [
                    ["name", "Plan name", "text"],
                    ["strategyLabel", "Strategy", "text"],
                    ["maxRiskPerTrade", "Risk per trade %", "number"],
                    ["maxDailyTrades", "Max trades / day", "number"],
                    ["maxDailyLoss", "Max daily loss %", "number"],
                    ["maxWeeklyLoss", "Max weekly loss %", "number"],
                    ["maxMonthlyLoss", "Max monthly loss %", "number"],
                    ["maxConsecutiveLosses", "Max consecutive losses", "number"],
                    ["minimumRR", "Minimum R:R", "number"],
                    ["entryTimeframe", "Entry timeframe", "text"],
                    ["analysisTimeframe", "Analysis timeframe", "text"],
                  ] as const
                ).map(([key, label, type]) => {
                  const rawValue = form[key];
                  return (
                    <label key={key}>
                      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                        {label}
                      </span>
                      <input
                        type={type}
                        step={type === "number" ? "0.1" : undefined}
                        className={controlClassName}
                        value={rawValue == null ? "" : String(rawValue)}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            [key]:
                              type === "number"
                                ? event.target.value === ""
                                  ? null
                                  : Number(event.target.value)
                                : event.target.value,
                          }))
                        }
                      />
                    </label>
                  );
                })}
              </div>

              <div className="mt-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Allowed sessions
                </p>
                <div className="flex flex-wrap gap-2">
                  {SESSIONS.map((session) => {
                    const selected = (form.allowedSessions || []).includes(session);
                    return (
                      <button
                        key={session}
                        type="button"
                        className={`rounded-full border px-3 py-1.5 text-sm font-semibold transition ${
                          selected
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-slate-200 text-slate-600 dark:border-white/10 dark:text-slate-300"
                        }`}
                        onClick={() =>
                          setForm((current) => ({
                            ...current,
                            allowedSessions: selected
                              ? (current.allowedSessions || []).filter(
                                  (item) => item !== session,
                                )
                              : [...(current.allowedSessions || []), session],
                          }))
                        }
                      >
                        {session}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="mt-4 block">
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Notes
                </span>
                <textarea
                  className={textareaClassName}
                  rows={3}
                  value={form.notes || ""}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      notes: event.target.value,
                    }))
                  }
                />
              </label>

              <div className="mt-4">
                <Button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleUpdateCore()}
                >
                  {saving ? "Saving..." : "Save as new version"}
                </Button>
              </div>
            </Card>

            <Card className="p-4 sm:p-5">
              <div className="flex items-center gap-2">
                <ClipboardList size={18} className="text-primary" />
                <h3 className="text-lg font-semibold text-slate-950 dark:text-white">
                  Rules and commitments
                </h3>
              </div>
              <div className="mt-4 space-y-4">
                {CATEGORIES.map((category) => {
                  const rules = grouped[category] || [];
                  if (!rules.length) return null;
                  return (
                    <div key={category}>
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                        {category}
                      </p>
                      <ul className="mt-2 space-y-2">
                        {rules.map((rule) => (
                          <li
                            key={rule._id || rule.title}
                            className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 dark:border-white/10 dark:bg-white/[0.03]"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-950 dark:text-white">
                                {rule.title}
                              </p>
                              {rule.description ? (
                                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                                  {rule.description}
                                </p>
                              ) : null}
                              <p className="mt-1 text-[11px] text-slate-400">
                                {rule.kind === "commitment"
                                  ? "Commitment"
                                  : "Rule"}
                                {rule.modifiedAt
                                  ? ` - updated ${new Date(rule.modifiedAt).toLocaleDateString()}`
                                  : ""}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                className="grid h-9 w-9 place-items-center rounded-full border border-slate-200 text-slate-500 dark:border-white/10"
                                onClick={() => void toggleRule(rule)}
                                aria-label={
                                  rule.enabled === false
                                    ? "Enable rule"
                                    : "Disable rule"
                                }
                              >
                                {rule.enabled === false ? (
                                  <ToggleLeft size={18} />
                                ) : (
                                  <ToggleRight size={18} className="text-primary" />
                                )}
                              </button>
                              {rule.source !== "system" ? (
                                <button
                                  type="button"
                                  className="grid h-9 w-9 place-items-center rounded-full border border-slate-200 text-rose-500 dark:border-white/10"
                                  onClick={() => void deleteRule(rule)}
                                  aria-label="Remove rule"
                                >
                                  <Trash2 size={16} />
                                </button>
                              ) : null}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>

              <form
                onSubmit={handleAddRule}
                className="mt-5 grid gap-3 border-t border-border pt-4 sm:grid-cols-2"
              >
                <label className="sm:col-span-2">
                  <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    New rule or commitment
                  </span>
                  <input
                    className={controlClassName}
                    placeholder="After two consecutive losses, take a 30-minute break"
                    value={ruleForm.title}
                    onChange={(event) =>
                      setRuleForm((current) => ({
                        ...current,
                        title: event.target.value,
                      }))
                    }
                    required
                  />
                </label>
                <label>
                  <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Category
                  </span>
                  <select
                    className={controlClassName}
                    value={ruleForm.category}
                    onChange={(event) =>
                      setRuleForm((current) => ({
                        ...current,
                        category: event.target
                          .value as TradingPlanRuleCategory,
                      }))
                    }
                  >
                    {CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="sm:col-span-2">
                  <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Description
                  </span>
                  <textarea
                    className={textareaClassName}
                    rows={2}
                    value={ruleForm.description || ""}
                    onChange={(event) =>
                      setRuleForm((current) => ({
                        ...current,
                        description: event.target.value,
                      }))
                    }
                  />
                </label>
                <div>
                  <Button type="submit" disabled={saving}>
                    <Plus size={15} />
                    Add to plan
                  </Button>
                </div>
              </form>
            </Card>

            {showHistory ? (
              <Card className="p-4 sm:p-5">
                <h3 className="text-lg font-semibold text-slate-950 dark:text-white">
                  Version history
                </h3>
                <ul className="mt-3 space-y-2">
                  {versions.map((version) => (
                    <li
                      key={version._id}
                      className="rounded-xl border border-slate-200 px-3 py-3 text-sm dark:border-white/10"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-slate-950 dark:text-white">
                          v{version.version || 1} - {version.status}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                          {new Date(version.validFrom).toLocaleString()} →{" "}
                          {version.status === "Active"
                            ? "present"
                            : new Date(version.validUntil).toLocaleString()}
                        </p>
                      </div>
                      {version.changeSummary ? (
                        <p className="mt-1 text-slate-500 dark:text-slate-400">
                          {version.changeSummary}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </Card>
            ) : null}
          </>
        )}
      </div>
    </DashboardShell>
  );
}
