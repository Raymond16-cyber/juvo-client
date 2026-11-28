import api from "@/lib/axios";
import {
  CreateTradingPlanPayload,
  PlanSuggestion,
  TradingPlan,
  TradingPlanRule,
} from "@/types/trading-plan.types";

export const listTradingPlansService = async (params?: {
  tradingAccount?: string;
  status?: string;
}) => {
  const response = await api.get<{ data: TradingPlan[] }>("/trading-plans", {
    params,
  });
  return response.data;
};

export const getTradingPlanService = async (planId: string) => {
  const response = await api.get<{ data: TradingPlan }>(
    `/trading-plans/${planId}`,
  );
  return response.data;
};

export const listTradingPlanVersionsService = async (planId: string) => {
  const response = await api.get<{ data: TradingPlan[] }>(
    `/trading-plans/${planId}/versions`,
  );
  return response.data;
};

export const createTradingPlanService = async (
  data: CreateTradingPlanPayload,
) => {
  const response = await api.post<{ data: TradingPlan }>("/trading-plans", {
    data,
  });
  return response.data;
};

export const updateTradingPlanService = async (
  planId: string,
  data: Partial<CreateTradingPlanPayload> & {
    status?: TradingPlan["status"];
    changeSummary?: string;
  },
) => {
  const response = await api.patch<{
    data: TradingPlan;
    versioned?: boolean;
    message?: string;
  }>(`/trading-plans/${planId}`, { data });
  return response.data;
};

export const addTradingPlanRuleService = async (
  planId: string,
  data: TradingPlanRule,
) => {
  const response = await api.post<{ data: TradingPlan; versioned?: boolean }>(
    `/trading-plans/${planId}/rules`,
    { data },
  );
  return response.data;
};

export const updateTradingPlanRuleService = async (
  planId: string,
  ruleId: string,
  data: Partial<TradingPlanRule>,
) => {
  const response = await api.patch<{ data: TradingPlan; versioned?: boolean }>(
    `/trading-plans/${planId}/rules/${ruleId}`,
    { data },
  );
  return response.data;
};

export const removeTradingPlanRuleService = async (
  planId: string,
  ruleId: string,
) => {
  const response = await api.delete<{ data: TradingPlan; versioned?: boolean }>(
    `/trading-plans/${planId}/rules/${ruleId}`,
  );
  return response.data;
};

export const listPlanSuggestionsService = async (params?: {
  status?: string;
}) => {
  const response = await api.get<{ data: PlanSuggestion[] }>(
    "/trading-plans/suggestions",
    { params },
  );
  return response.data;
};

export const resolvePlanSuggestionService = async (
  suggestionId: string,
  payload: { action: "approve" | "decline"; tradingAccount?: string },
) => {
  const response = await api.post<{
    data: PlanSuggestion;
    plan?: TradingPlan | null;
    message?: string;
  }>(`/trading-plans/suggestions/${suggestionId}/resolve`, {
    data: payload,
  });
  return response.data;
};
