"use client";

import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { getApiErrorMessage } from "@/lib/axios";
import {
  getAiAccessService,
  hasAiFeature,
  planComplianceService,
  updatePlanComplianceService,
} from "@/services/ai.service";
import { AiAccess } from "@/types/ai.types";
import { ComplianceCheck } from "@/types/trading-plan.types";
import { ClipboardCheck, LockKeyhole } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

type ComplianceResult = {
  followed?: ComplianceCheck[];
  violated?: ComplianceCheck[];
  unknown?: ComplianceCheck[];
  needsConfirmation?: ComplianceCheck[];
  notApplicable?: ComplianceCheck[];
  notConfigured?: ComplianceCheck[];
  notRecorded?: ComplianceCheck[];
  checks?: ComplianceCheck[];
  interpretation?: string;
  question?: string;
  score?: number | null;
  planVersion?: number | null;
  planName?: string | null;
  methodology?: string;
  counts?: {
    followed?: number;
    violated?: number;
    unknown?: number;
    needs_confirmation?: number;
    not_applicable?: number;
    total?: number;
    notConfigured?: number;
    notRecorded?: number;
  };
};

type PlanComplianceCardProps = {
  journalId: string;
  tradeId?: string;
};

function checkTitle(item: ComplianceCheck) {
  if (item.title) return item.title;
  const label = item.label || item.rule || "Rule";
  const labels: Record<string, string> = {
    max_risk_per_trade: "Maximum risk per trade",
    minimum_rr: "Minimum risk/reward ratio",
    max_daily_trades: "Maximum trades per day",
    allowed_sessions: "Allowed trading sessions",
    max_daily_loss: "Maximum daily loss",
    followed_trading_plan: "Trading plan adherence",
    followed_risk_management: "Risk-management adherence",
    revenge_trading: "Revenge trading",
  };
  return labels[label] || label;
}

function checkDetail(item: ComplianceCheck) {
  return item.evidence || item.reason || item.manualNote || "";
}

function statusTone(status?: string) {
  if (status === "followed") return "text-emerald-700 dark:text-emerald-300";
  if (status === "violated") return "text-rose-700 dark:text-rose-300";
  if (status === "needs_confirmation") {
    return "text-amber-700 dark:text-amber-300";
  }
  return "text-slate-600 dark:text-slate-300";
}

export default function PlanComplianceCard({
  journalId,
  tradeId,
}: PlanComplianceCardProps) {
  const [access, setAccess] = useState<AiAccess | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ComplianceResult | null>(null);
  const [updatingLabel, setUpdatingLabel] = useState<string | null>(null);

  useEffect(() => {
    getAiAccessService()
      .then((response) => setAccess(response.data))
      .catch(() => undefined);
  }, []);

  const canUse = hasAiFeature(access, "plan_compliance_check");

  const runCheck = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await planComplianceService({ journalId, tradeId });
      setResult((response.data || null) as ComplianceResult);
    } catch (checkError) {
      setError(
        getApiErrorMessage(
          checkError,
          "Juvo could not review this trade against your plan.",
        ),
      );
    } finally {
      setLoading(false);
    }
  };

  const markManual = async (
    item: ComplianceCheck,
    status: "followed" | "violated" | "not_applicable",
  ) => {
    const key = item.label || item.title || "";
    setUpdatingLabel(key);
    setError(null);
    try {
      const response = await updatePlanComplianceService({
        journalId,
        label: item.label,
        ruleId: item.ruleId || undefined,
        status,
      });
      setResult((response.data || null) as ComplianceResult);
    } catch (updateError) {
      setError(
        getApiErrorMessage(
          updateError,
          "Unable to save your compliance mark.",
        ),
      );
    } finally {
      setUpdatingLabel(null);
    }
  };

  const needsConfirmation =
    result?.needsConfirmation ||
    (result?.checks || []).filter(
      (item) => item.status === "needs_confirmation",
    );

  return (
    <Card className="min-w-0 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-border bg-slate-50 text-slate-600 dark:bg-white/[0.04] dark:text-slate-300">
          <ClipboardCheck size={18} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold text-slate-950 dark:text-white">
            Plan compliance
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Compare this journaled session with the plan version that applied at
            the time.
          </p>
        </div>
      </div>

      {!canUse ? (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300">
          <div className="flex items-center gap-2 font-semibold">
            <LockKeyhole size={14} className="shrink-0" />
            Pro and Super
          </div>
          <p className="mt-1">
            Upgrade to review trades against your own plan rules.
          </p>
          <Link
            href="/home/general/subscriptions"
            className="mt-2 inline-flex min-h-11 items-center font-semibold text-primary"
          >
            View plans
          </Link>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            type="button"
            className="h-11 px-3 text-sm"
            disabled={loading}
            onClick={() => void runCheck()}
          >
            {loading ? "Reviewing..." : result ? "Refresh review" : "Review vs plan"}
          </Button>
          <Link
            href="/home/plan"
            className="inline-flex h-11 items-center rounded-full border border-slate-200 px-3 text-sm font-semibold text-slate-700 dark:border-white/10 dark:text-slate-200"
          >
            Edit trading plan
          </Link>
        </div>
      )}

      {error ? (
        <p className="juvo-break-words mt-3 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </p>
      ) : null}

      {result ? (
        <div className="mt-4 space-y-3 text-sm">
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 dark:border-white/10 dark:bg-white/[0.03]">
            {(() => {
              const followed = result.counts?.followed || 0;
              const violated = result.counts?.violated || 0;
              const scored = followed + violated;
              const unverified = result.counts?.unknown || 0;
              const pending =
                result.counts?.needs_confirmation ||
                needsConfirmation.length ||
                0;
              const summary =
                scored > 0
                  ? `${followed} of ${scored} checked rules followed`
                  : pending > 0
                    ? `${pending} rule${pending === 1 ? "" : "s"} still need your confirmation`
                    : "No scored rules on this review yet";

              return (
                <>
                  <p className="font-semibold text-slate-950 dark:text-white">
                    {summary}
                  </p>
                  <p className="mt-1 text-slate-500 dark:text-slate-400">
                    {violated > 0 ? `${violated} broken` : "None broken"}
                    {unverified > 0 ? ` - ${unverified} could not be verified` : ""}
                    {pending > 0 ? ` - ${pending} need confirmation` : ""}
                    {result.planVersion
                      ? ` - using plan version ${result.planVersion}`
                      : ""}
                  </p>
                  <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
                    Unverified and unconfirmed items are left out of this summary.
                    They are not counted as breaks.
                  </p>
                </>
              );
            })()}
          </div>

          {result.interpretation ? (
            <p className="juvo-break-words leading-6 text-slate-600 dark:text-slate-300">
              {result.interpretation}
            </p>
          ) : null}

          {[
            {
              label: "Followed",
              items: result.followed || [],
              tone: "text-emerald-700 dark:text-emerald-300",
            },
            {
              label: "Violated",
              items: result.violated || [],
              tone: "text-rose-700 dark:text-rose-300",
            },
            {
              label: "Needs confirmation",
              items: needsConfirmation,
              tone: "text-amber-700 dark:text-amber-300",
            },
            {
              label: "Could not verify",
              items: result.unknown || [],
              tone: "text-amber-700 dark:text-amber-300",
            },
            {
              label: "Not configured (not scored)",
              items: result.notConfigured || [],
              tone: "text-slate-600 dark:text-slate-300",
            },
            {
              label: "Not recorded (not scored)",
              items: result.notRecorded || [],
              tone: "text-slate-600 dark:text-slate-300",
            },
          ].map((group) =>
            group.items.length ? (
              <div key={group.label}>
                <p className={`font-semibold ${group.tone}`}>{group.label}</p>
                <ul className="mt-1 space-y-2 text-slate-600 dark:text-slate-300">
                  {group.items.map((item, index) => (
                    <li
                      key={`${group.label}-${index}`}
                      className="rounded-lg border border-slate-200/80 px-2.5 py-2 dark:border-white/10"
                    >
                      <p className={`font-medium ${statusTone(item.status)}`}>
                        {checkTitle(item)}
                      </p>
                      {checkDetail(item) ? (
                        <p className="mt-0.5 text-xs leading-5">
                          {checkDetail(item)}
                        </p>
                      ) : null}
                      {item.status === "needs_confirmation" ||
                      item.source === "manual" ? (
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button
                            type="button"
                            className="rounded-full border border-emerald-200 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-500/30 dark:text-emerald-300"
                            disabled={updatingLabel === (item.label || item.title)}
                            onClick={() => void markManual(item, "followed")}
                          >
                            Mark followed
                          </button>
                          <button
                            type="button"
                            className="rounded-full border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:text-rose-300"
                            disabled={updatingLabel === (item.label || item.title)}
                            onClick={() => void markManual(item, "violated")}
                          >
                            Mark violated
                          </button>
                          <button
                            type="button"
                            className="rounded-full border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:border-white/10 dark:text-slate-300"
                            disabled={updatingLabel === (item.label || item.title)}
                            onClick={() =>
                              void markManual(item, "not_applicable")
                            }
                          >
                            Not applicable
                          </button>
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null,
          )}

          {result.question ? (
            <p className="rounded-xl border border-primary/20 bg-primary/5 px-3 py-2 text-slate-700 dark:border-primary/30 dark:bg-primary/10 dark:text-slate-200">
              {result.question}
            </p>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}
