"use client";

import Button from "@/components/ui/Button";
import { getApiErrorMessage } from "@/lib/axios";
import { controlClassName, textareaClassName } from "@/lib/ui";
import {
  generateTradeAnalysisService,
  submitTradeReviewService,
} from "@/services/journal.service";
import {
  ReviewAnswer,
  TradeAiAnalysis,
  TradeReviewPayload,
  TradeSummary,
} from "@/types/journal.types";
import { Sparkles, X } from "lucide-react";
import { FormEvent, useMemo, useState } from "react";

const EMOTIONS = [
  "confident",
  "calm",
  "fearful",
  "anxious",
  "excited",
  "impatient",
  "frustrated",
  "greedy",
  "uncertain",
  "disciplined",
  "other",
] as const;

const ANSWERS: ReviewAnswer[] = ["yes", "partially", "no", "not_applicable"];

type PostTradeReviewModalProps = {
  journalId: string;
  trade: TradeSummary;
  open: boolean;
  onClose: () => void;
  onSaved: (trade: TradeSummary, analysis?: TradeAiAnalysis | null) => void;
};

function toggleValue(list: string[], value: string) {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];
}

export default function PostTradeReviewModal({
  journalId,
  trade,
  open,
  onClose,
  onSaved,
}: PostTradeReviewModalProps) {
  const [form, setForm] = useState<TradeReviewPayload>({
    emotionsBefore: [],
    emotionsDuring: [],
    emotionsAfter: [],
    followedTradingPlan: "",
    respectedRisk: "",
    followedStrategy: "",
    enteredForRightReasons: "",
    exitedAccordingToPlan: "",
    impulsiveDecisions: "",
    whyEntered: trade.setup?.entryReason || "",
    whyClosed: "",
    whatWentWell: "",
    whatCouldImprove: "",
    lessonLearned: "",
    wouldTakeAgain: "",
    notes: "",
  });
  const [saving, setSaving] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<TradeAiAnalysis | null>(null);

  const title = useMemo(
    () => `${trade.symbol} ${trade.direction} review`,
    [trade.direction, trade.symbol],
  );

  if (!open) return null;

  const submit = async (payload: TradeReviewPayload) => {
    setSaving(true);
    setError(null);
    try {
      const response = await submitTradeReviewService(
        journalId,
        trade._id,
        payload,
      );
      let nextAnalysis: TradeAiAnalysis | null = null;
      if (!payload.skip) {
        setAnalyzing(true);
        try {
          const ai = await generateTradeAnalysisService({
            journalId,
            tradeId: trade._id,
          });
          nextAnalysis = ai.data;
          setAnalysis(ai.data);
        } catch {
          // Review still counts even if AI analysis is unavailable.
        } finally {
          setAnalyzing(false);
        }
      }
      onSaved(response.data, nextAnalysis);
      if (payload.skip) onClose();
    } catch (submitError) {
      setError(
        getApiErrorMessage(submitError, "Unable to save the trade review."),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submit(form);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-3 sm:items-center">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-white/10 dark:bg-card">
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur dark:border-white/10 dark:bg-card/95">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
              Immediate review
            </p>
            <h2 className="mt-1 text-lg font-semibold text-slate-950 dark:text-white">
              {title}
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Quick reflection only. Skip anything that does not apply.
            </p>
          </div>
          <button
            type="button"
            className="grid h-9 w-9 place-items-center rounded-full border border-slate-200 text-slate-500 dark:border-white/10"
            onClick={onClose}
            aria-label="Close review"
          >
            <X size={16} />
          </button>
        </div>

        <form className="space-y-5 p-4" onSubmit={handleSubmit}>
          {(
            [
              ["emotionsBefore", "Before entry"],
              ["emotionsDuring", "During the trade"],
              ["emotionsAfter", "After closing"],
            ] as const
          ).map(([key, label]) => (
            <div key={key}>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {label}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {EMOTIONS.map((emotion) => {
                  const selected = (form[key] || []).includes(emotion);
                  return (
                    <button
                      key={`${key}-${emotion}`}
                      type="button"
                      className={`rounded-full border px-3 py-1.5 text-sm font-semibold capitalize ${
                        selected
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-slate-200 text-slate-600 dark:border-white/10 dark:text-slate-300"
                      }`}
                      onClick={() =>
                        setForm((current) => ({
                          ...current,
                          [key]: toggleValue(current[key] || [], emotion),
                        }))
                      }
                    >
                      {emotion}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                ["followedTradingPlan", "Followed the plan?"],
                ["respectedRisk", "Respected risk?"],
                ["followedStrategy", "Followed strategy?"],
                ["enteredForRightReasons", "Entered for the right reasons?"],
                ["exitedAccordingToPlan", "Exited according to plan?"],
                ["impulsiveDecisions", "Any impulsive decisions?"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="block">
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {label}
                </span>
                <select
                  className={controlClassName}
                  value={form[key] || ""}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      [key]: event.target.value as ReviewAnswer,
                    }))
                  }
                >
                  <option value="">Skip</option>
                  {ANSWERS.map((answer) => (
                    <option key={answer} value={answer}>
                      {answer.replaceAll("_", " ")}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>

          <div className="grid gap-3">
            {(
              [
                ["whyEntered", "Why did you enter?"],
                ["whyClosed", "Why did you close?"],
                ["whatWentWell", "What went well?"],
                ["whatCouldImprove", "What could improve?"],
                ["lessonLearned", "What did you learn?"],
              ] as const
            ).map(([key, label]) => (
              <label key={key}>
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {label}
                </span>
                <textarea
                  className={textareaClassName}
                  rows={2}
                  value={form[key] || ""}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      [key]: event.target.value,
                    }))
                  }
                />
              </label>
            ))}
          </div>

          <label>
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Would you take this again?
            </span>
            <select
              className={controlClassName}
              value={form.wouldTakeAgain || ""}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  wouldTakeAgain: event.target.value as
                    | "yes"
                    | "no"
                    | "depends"
                    | "",
                }))
              }
            >
              <option value="">Skip</option>
              <option value="yes">Yes</option>
              <option value="no">No</option>
              <option value="depends">Depends</option>
            </select>
          </label>

          {error ? (
            <p className="text-sm text-rose-700 dark:text-rose-300">{error}</p>
          ) : null}

          {analysis ? (
            <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-sm dark:border-primary/30 dark:bg-primary/10">
              <p className="flex items-center gap-2 font-semibold text-slate-950 dark:text-white">
                <Sparkles size={14} className="text-primary" />
                Juvo analysis
              </p>
              <p className="mt-2 leading-6 text-slate-600 dark:text-slate-300">
                {analysis.summary}
              </p>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-4 dark:border-white/10">
            {analysis ? (
              <Button type="button" onClick={onClose}>
                Done
              </Button>
            ) : (
              <>
                <Button type="submit" disabled={saving || analyzing}>
                  {analyzing
                    ? "Analyzing..."
                    : saving
                      ? "Saving..."
                      : "Save review"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={saving || analyzing}
                  onClick={() => void submit({ skip: true })}
                >
                  Skip for now
                </Button>
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
