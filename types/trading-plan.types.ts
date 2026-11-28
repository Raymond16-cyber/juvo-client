export type TradingPlanStatus = "Active" | "Completed" | "Archived";

export type TradingPlanRuleCategory =
  | "Risk"
  | "Strategy"
  | "Sessions"
  | "Behaviour"
  | "Commitment"
  | "General";

export type TradingPlanRuleKind = "rule" | "commitment";

export type TradingSessionName =
  | "Asian"
  | "Sydney"
  | "Tokyo"
  | "London"
  | "New York";

export interface TradingPlanRule {
  _id?: string;
  key?: string;
  title: string;
  description?: string;
  category: TradingPlanRuleCategory;
  kind?: TradingPlanRuleKind;
  enabled?: boolean;
  value?: unknown;
  metric?: string | null;
  source?: "manual" | "ai_suggestion" | "system";
  suggestionId?: string | null;
  addedAt?: string;
  modifiedAt?: string;
}

export interface TradingPlan {
  _id: string;
  name: string;
  planKey?: string;
  version?: number;
  supersedes?: string | null;
  validFrom: string;
  validUntil: string;
  strategy?: string | { _id: string; name?: string } | null;
  strategyLabel?: string;
  maxRiskPerTrade?: number | null;
  maxDailyTrades?: number | null;
  maxDailyLoss?: number | null;
  maxWeeklyLoss?: number | null;
  maxMonthlyLoss?: number | null;
  maxConsecutiveLosses?: number | null;
  minimumRR?: number | null;
  entryTimeframe?: string;
  analysisTimeframe?: string;
  userId: string;
  tradingAccount:
    | string
    | {
        _id: string;
        accountName?: string;
        broker?: string;
        currency?: string;
        accountCurrency?: string;
      };
  allowedSessions?: TradingSessionName[];
  customHours?: {
    start?: string;
    end?: string;
    timezone?: string;
  };
  status: TradingPlanStatus;
  rules?: TradingPlanRule[];
  notes?: string;
  checklist?: Array<{
    title: string;
    description?: string;
    required?: boolean;
  }>;
  changeSummary?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateTradingPlanPayload {
  name: string;
  tradingAccount: string;
  strategy?: string | null;
  strategyLabel?: string;
  maxRiskPerTrade?: number | null;
  maxDailyTrades?: number | null;
  maxDailyLoss?: number | null;
  maxWeeklyLoss?: number | null;
  maxMonthlyLoss?: number | null;
  maxConsecutiveLosses?: number | null;
  minimumRR?: number | null;
  entryTimeframe?: string;
  analysisTimeframe?: string;
  allowedSessions?: TradingSessionName[];
  customHours?: {
    start?: string;
    end?: string;
    timezone?: string;
  };
  notes?: string;
  rules?: TradingPlanRule[];
  validFrom?: string;
  validUntil?: string;
}

export type PlanSuggestionType =
  | "new_rule"
  | "new_commitment"
  | "modify_rule"
  | "deactivate_rule";

export type PlanSuggestionStatus =
  | "pending"
  | "approved"
  | "declined"
  | "expired";

export interface PlanSuggestion {
  _id: string;
  type: PlanSuggestionType;
  category: TradingPlanRuleCategory;
  title: string;
  description?: string;
  proposedRule?: {
    title?: string;
    description?: string;
    category?: TradingPlanRuleCategory;
    kind?: TradingPlanRuleKind;
    metric?: string | null;
    value?: unknown;
    enabled?: boolean;
  };
  reason?: string;
  supportingContext?: string;
  targetPlanId?: string | null;
  targetExistingRuleId?: string | null;
  status: PlanSuggestionStatus;
  resultingPlanId?: string | null;
  resultingRuleId?: string | null;
  createdAt?: string;
  resolvedAt?: string | null;
}

export type ComplianceStatus =
  | "followed"
  | "violated"
  | "unknown"
  | "needs_confirmation"
  | "not_applicable"
  | "not_configured"
  | "not_recorded";

export interface ComplianceCheck {
  ruleId?: string | null;
  label?: string;
  title?: string;
  category?: string;
  status?: ComplianceStatus;
  evidence?: string;
  source?: "auto" | "manual" | "ai";
  manualNote?: string;
  reason?: string;
  rule?: string;
}
