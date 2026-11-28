"use client";

import Button from "@/components/ui/Button";
import { getApiErrorMessage } from "@/lib/axios";
import { useAccountsStore } from "@/stores/accounts.store";
import { useNoticeStore } from "@/stores/notice.store";
import { useTradingPlanStore } from "@/stores/trading-plan.store";
import { PlanSuggestion } from "@/types/trading-plan.types";
import { Check, ClipboardList, Sparkles, X } from "lucide-react";
import { useState } from "react";

type PlanSuggestionCardProps = {
  suggestion: PlanSuggestion;
  onResolved?: (suggestion: PlanSuggestion) => void;
};

function actionLabel(type: PlanSuggestion["type"]) {
  if (type === "modify_rule") return "Update my plan";
  if (type === "deactivate_rule") return "Deactivate rule";
  if (type === "new_commitment") return "Add commitment";
  return "Add to my plan";
}

export default function PlanSuggestionCard({
  suggestion,
  onResolved,
}: PlanSuggestionCardProps) {
  const resolveSuggestion = useTradingPlanStore(
    (state) => state.resolveSuggestion,
  );
  const accounts = useAccountsStore((state) => state.accounts);
  const selectedAccountId = useAccountsStore((state) => state.selectedAccountId);
  const showNotice = useNoticeStore((state) => state.showNotice);
  const [current, setCurrent] = useState(suggestion);
  const [busy, setBusy] = useState<"approve" | "decline" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const resolve = async (action: "approve" | "decline") => {
    setBusy(action);
    setError(null);
    try {
      const tradingAccount =
        selectedAccountId ||
        accounts.find((account) => account.isActive)?._id ||
        accounts[0]?._id;
      const result = await resolveSuggestion(current._id, {
        action,
        tradingAccount,
      });
      setCurrent(result.suggestion);
      onResolved?.(result.suggestion);
      showNotice({
        tone: "info",
        title:
          action === "approve"
            ? "Added to your trading plan"
            : "Suggestion dismissed",
        body:
          action === "approve"
            ? "Your plan was versioned with the approved rule."
            : "No changes were made to your trading plan.",
      });
    } catch (resolveError) {
      setError(
        getApiErrorMessage(
          resolveError,
          "Juvo could not update your trading plan suggestion.",
        ),
      );
    } finally {
      setBusy(null);
    }
  };

  const pending = current.status === "pending";

  return (
    <div className="mt-3 overflow-hidden rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/10 via-slate-50 to-white p-3.5 dark:from-primary/15 dark:via-white/[0.04] dark:to-white/[0.02]">
      <div className="flex items-start gap-3">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-primary/30 bg-white/80 text-primary dark:bg-white/[0.06]">
          <Sparkles size={16} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
              Juvo AI plan suggestion
            </p>
            <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300">
              {current.category}
            </span>
          </div>
          <h3 className="mt-1.5 text-sm font-semibold text-slate-950 dark:text-white">
            {current.proposedRule?.title || current.title}
          </h3>
          <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">
            {current.proposedRule?.description || current.description}
          </p>
          {current.reason ? (
            <p className="mt-2 flex gap-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
              <ClipboardList size={14} className="mt-0.5 shrink-0" />
              <span>{current.reason}</span>
            </p>
          ) : null}
        </div>
      </div>

      {pending ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            type="button"
            className="h-10 px-3 text-sm"
            disabled={Boolean(busy)}
            onClick={() => void resolve("approve")}
          >
            <Check size={15} />
            {busy === "approve" ? "Adding..." : actionLabel(current.type)}
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="h-10 px-3 text-sm"
            disabled={Boolean(busy)}
            onClick={() => void resolve("decline")}
          >
            <X size={15} />
            {busy === "decline" ? "Saving..." : "Not now"}
          </Button>
        </div>
      ) : (
        <p className="mt-3 text-sm font-medium text-slate-600 dark:text-slate-300">
          {current.status === "approved"
            ? "Added to your trading plan."
            : "Dismissed for now."}
        </p>
      )}

      {error ? (
        <p className="mt-2 text-sm text-rose-700 dark:text-rose-300">{error}</p>
      ) : null}
    </div>
  );
}
