"use client";

import Button from "@/components/ui/Button";
import { JournalDetailTrade, TradeAiAnalysis } from "@/types/journal.types";
import { Sparkles } from "lucide-react";

type TradeLifecyclePanelProps = {
  trade: JournalDetailTrade;
  onReview?: () => void;
};

function formatAnswer(value?: string | null) {
  if (!value) return null;
  return value.replaceAll("_", " ");
}

function ListBlock({
  title,
  items,
}: {
  title: string;
  items?: string[] | null;
}) {
  if (!items?.length) return null;
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {title}
      </p>
      <ul className="mt-1.5 space-y-1 text-sm text-slate-600 dark:text-slate-300">
        {items.map((item) => (
          <li key={`${title}-${item}`}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function AnalysisBlock({ analysis }: { analysis: TradeAiAnalysis }) {
  return (
    <div className="mt-3 space-y-3 rounded-xl border border-primary/20 bg-primary/5 p-3 dark:border-primary/30 dark:bg-primary/10">
      <p className="flex items-center gap-2 text-sm font-semibold text-slate-950 dark:text-white">
        <Sparkles size={14} className="text-primary" />
        Juvo trade analysis
      </p>
      {analysis.summary ? (
        <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">
          {analysis.summary}
        </p>
      ) : null}
      <ListBlock title="Strengths" items={analysis.strengths} />
      <ListBlock title="Improvements" items={analysis.improvements} />
      <ListBlock title="Plan" items={analysis.planObservations} />
      <ListBlock title="Risk" items={analysis.riskObservations} />
      <ListBlock title="Behaviour" items={analysis.behaviouralObservations} />
      <ListBlock title="Lessons" items={analysis.lessons} />
      <ListBlock title="Recommendations" items={analysis.recommendations} />
    </div>
  );
}

export default function TradeLifecyclePanel({
  trade,
  onReview,
}: TradeLifecyclePanelProps) {
  const review = trade.postTradeReview;
  const setup = trade.setup;
  const needsReview =
    trade.status !== "Open" &&
    trade.status !== "Cancelled" &&
    !review?.completedAt &&
    Boolean(onReview);

  const emotionLine = [
    review?.emotionsBefore?.length
      ? `Before: ${review.emotionsBefore.join(", ")}`
      : null,
    review?.emotionsDuring?.length
      ? `During: ${review.emotionsDuring.join(", ")}`
      : null,
    review?.emotionsAfter?.length
      ? `After: ${review.emotionsAfter.join(", ")}`
      : null,
  ].filter(Boolean);

  return (
    <div className="mt-4 space-y-3">
      {(setup?.entryReason ||
        setup?.tradeThesis ||
        setup?.pointOfInterest ||
        setup?.higherTimeframeBias ||
        trade.strategyLabel ||
        trade.orderType) && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-white/10 dark:bg-white/[0.04]">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Setup
          </p>
          <div className="mt-2 space-y-1 text-slate-600 dark:text-slate-300">
            {trade.strategyLabel ? (
              <p>Strategy: {trade.strategyLabel}</p>
            ) : null}
            {trade.orderType ? <p>Order: {trade.orderType}</p> : null}
            {setup?.higherTimeframeBias ? (
              <p>HTF bias: {setup.higherTimeframeBias}</p>
            ) : null}
            {setup?.marketStructure ? (
              <p>Structure: {setup.marketStructure}</p>
            ) : null}
            {setup?.pointOfInterest ? (
              <p>POI: {setup.pointOfInterest}</p>
            ) : null}
            {setup?.entryConfirmation ? (
              <p>Confirmation: {setup.entryConfirmation}</p>
            ) : null}
            {setup?.entryReason ? <p>Entry reason: {setup.entryReason}</p> : null}
            {setup?.tradeThesis ? <p>Thesis: {setup.tradeThesis}</p> : null}
          </div>
        </div>
      )}

      {(trade.closeReason ||
        trade.hitTakeProfit != null ||
        trade.hitStopLoss != null ||
        trade.exitFollowedPlan ||
        (trade.partialCloses && trade.partialCloses.length > 0) ||
        trade.remainingLotSize != null) && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-white/10 dark:bg-white/[0.04]">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Close details
          </p>
          <div className="mt-2 space-y-1 text-slate-600 dark:text-slate-300">
            {trade.closeReason ? (
              <p>Reason: {formatAnswer(trade.closeReason)}</p>
            ) : null}
            {trade.hitTakeProfit != null ? (
              <p>Hit TP: {trade.hitTakeProfit ? "Yes" : "No"}</p>
            ) : null}
            {trade.hitStopLoss != null ? (
              <p>Hit SL: {trade.hitStopLoss ? "Yes" : "No"}</p>
            ) : null}
            {trade.exitFollowedPlan ? (
              <p>Exit followed plan: {formatAnswer(trade.exitFollowedPlan)}</p>
            ) : null}
            {trade.remainingLotSize != null && trade.status === "Open" ? (
              <p>Remaining size: {trade.remainingLotSize}</p>
            ) : null}
            {trade.partialCloses?.length ? (
              <p>Partial closes: {trade.partialCloses.length}</p>
            ) : null}
          </div>
        </div>
      )}

      {review?.completedAt ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm dark:border-white/10 dark:bg-white/[0.04]">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Post-trade review
          </p>
          {emotionLine.length ? (
            <div className="mt-2 space-y-1 text-slate-600 dark:text-slate-300">
              {emotionLine.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          ) : null}
          <div className="mt-2 grid gap-1 text-slate-600 dark:text-slate-300 sm:grid-cols-2">
            {[
              ["Plan", review.followedTradingPlan],
              ["Risk", review.respectedRisk],
              ["Strategy", review.followedStrategy],
              ["Entry reasons", review.enteredForRightReasons],
              ["Exit plan", review.exitedAccordingToPlan],
              ["Impulsive", review.impulsiveDecisions],
            ].map(([label, answer]) =>
              answer ? (
                <p key={String(label)}>
                  {label}: {formatAnswer(String(answer))}
                </p>
              ) : null,
            )}
          </div>
          {[
            review.whyEntered,
            review.whyClosed,
            review.whatWentWell,
            review.whatCouldImprove,
            review.lessonLearned,
          ].some(Boolean) ? (
            <div className="mt-2 space-y-1 text-slate-600 dark:text-slate-300">
              {review.whyEntered ? <p>Entered: {review.whyEntered}</p> : null}
              {review.whyClosed ? <p>Closed: {review.whyClosed}</p> : null}
              {review.whatWentWell ? <p>Went well: {review.whatWentWell}</p> : null}
              {review.whatCouldImprove ? (
                <p>Improve: {review.whatCouldImprove}</p>
              ) : null}
              {review.lessonLearned ? (
                <p>Lesson: {review.lessonLearned}</p>
              ) : null}
              {review.wouldTakeAgain ? (
                <p>Take again: {review.wouldTakeAgain}</p>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {needsReview ? (
        <Button
          type="button"
          variant="secondary"
          className="h-10 px-3"
          onClick={onReview}
        >
          Complete trade review
        </Button>
      ) : null}

      {trade.aiTradeAnalysis?.summary ||
      trade.aiTradeAnalysis?.strengths?.length ? (
        <AnalysisBlock analysis={trade.aiTradeAnalysis} />
      ) : null}
    </div>
  );
}
