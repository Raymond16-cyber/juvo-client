import {
  addTradingPlanRuleService,
  createTradingPlanService,
  listTradingPlanVersionsService,
  listTradingPlansService,
  removeTradingPlanRuleService,
  resolvePlanSuggestionService,
  updateTradingPlanRuleService,
  updateTradingPlanService,
} from "@/services/trading-plan.service";
import {
  CreateTradingPlanPayload,
  PlanSuggestion,
  TradingPlan,
  TradingPlanRule,
} from "@/types/trading-plan.types";
import { create } from "zustand";

interface TradingPlanStore {
  plans: TradingPlan[];
  versions: TradingPlan[];
  isLoading: boolean;
  error: string | null;
  fetchPlans: (params?: {
    tradingAccount?: string;
    status?: string;
  }) => Promise<TradingPlan[]>;
  fetchVersions: (planId: string) => Promise<TradingPlan[]>;
  createPlan: (data: CreateTradingPlanPayload) => Promise<TradingPlan>;
  updatePlan: (
    planId: string,
    data: Partial<CreateTradingPlanPayload> & {
      status?: TradingPlan["status"];
      changeSummary?: string;
    },
  ) => Promise<TradingPlan>;
  addRule: (planId: string, data: TradingPlanRule) => Promise<TradingPlan>;
  updateRule: (
    planId: string,
    ruleId: string,
    data: Partial<TradingPlanRule>,
  ) => Promise<TradingPlan>;
  removeRule: (planId: string, ruleId: string) => Promise<TradingPlan>;
  resolveSuggestion: (
    suggestionId: string,
    payload: { action: "approve" | "decline"; tradingAccount?: string },
  ) => Promise<{ suggestion: PlanSuggestion; plan?: TradingPlan | null }>;
}

function upsertPlan(plans: TradingPlan[], next: TradingPlan) {
  const withoutOldActive =
    next.status === "Active"
      ? plans.filter((plan) => {
          const sameAccount =
            String(
              typeof plan.tradingAccount === "object"
                ? plan.tradingAccount._id
                : plan.tradingAccount,
            ) ===
            String(
              typeof next.tradingAccount === "object"
                ? next.tradingAccount._id
                : next.tradingAccount,
            );
          return !(sameAccount && plan.status === "Active");
        })
      : plans.filter((plan) => plan._id !== next._id);
  return [next, ...withoutOldActive.filter((plan) => plan._id !== next._id)];
}

export const useTradingPlanStore = create<TradingPlanStore>((set) => ({
  plans: [],
  versions: [],
  isLoading: false,
  error: null,
  fetchPlans: async (params) => {
    set({ isLoading: true, error: null });
    try {
      const response = await listTradingPlansService(params);
      set({ plans: response.data, isLoading: false });
      return response.data;
    } catch (error) {
      void error;
      set({ error: "Unable to load trading plans.", isLoading: false });
      throw error;
    }
  },
  fetchVersions: async (planId) => {
    const response = await listTradingPlanVersionsService(planId);
    set({ versions: response.data });
    return response.data;
  },
  createPlan: async (data) => {
    const response = await createTradingPlanService(data);
    set((state) => ({ plans: upsertPlan(state.plans, response.data) }));
    return response.data;
  },
  updatePlan: async (planId, data) => {
    const response = await updateTradingPlanService(planId, data);
    set((state) => ({ plans: upsertPlan(state.plans, response.data) }));
    return response.data;
  },
  addRule: async (planId, data) => {
    const response = await addTradingPlanRuleService(planId, data);
    set((state) => ({ plans: upsertPlan(state.plans, response.data) }));
    return response.data;
  },
  updateRule: async (planId, ruleId, data) => {
    const response = await updateTradingPlanRuleService(planId, ruleId, data);
    set((state) => ({ plans: upsertPlan(state.plans, response.data) }));
    return response.data;
  },
  removeRule: async (planId, ruleId) => {
    const response = await removeTradingPlanRuleService(planId, ruleId);
    set((state) => ({ plans: upsertPlan(state.plans, response.data) }));
    return response.data;
  },
  resolveSuggestion: async (suggestionId, payload) => {
    const response = await resolvePlanSuggestionService(suggestionId, payload);
    if (response.plan) {
      set((state) => ({ plans: upsertPlan(state.plans, response.plan!) }));
    }
    return { suggestion: response.data, plan: response.plan };
  },
}));
