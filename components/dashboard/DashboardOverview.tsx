"use client";


import { animateDashboardEntrance } from "@/animations/dashboard";
import EmailVerificationBanner from "@/components/auth/EmailVerificationBanner";
import AccountSummary from "@/components/dashboard/AccountSummary";
import BehavioralInsights from "@/components/dashboard/BehavioralInsights";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import JournalStreakCard from "@/components/dashboard/JournalStreakCard";
import MetricCard from "@/components/dashboard/MetricCard";
import MyDayWorkflowModal from "@/components/dashboard/MyDayWorkflowModal";
import NoTradeDayModal from "@/components/dashboard/NoTradeDayModal";
import PerformanceChart from "@/components/dashboard/PerformanceChart";
import QuickActions from "@/components/dashboard/QuickActions";
import RecentTrades from "@/components/dashboard/RecentTrades";
import TodayJournalStatus from "@/components/dashboard/TodayJournalStatus";
import TradingGoals from "@/components/dashboard/TradingGoals";

import {
  filterByAccount,
  getSelectedAccount,
  isAccountInPlay,
} from "@/lib/account";
import { formatMoney, formatNumber } from "@/lib/format";

import { useAccountsStore } from "@/stores/accounts.store";
import { useAnalyticsStore } from "@/stores/analytics.store";
import { useAuthStore } from "@/stores/auth.store";
import { useBrokerStore } from "@/stores/broker.store";
import { useGoalsStore } from "@/stores/goals.store";
import { useJournalStore } from "@/stores/journal.store";

import {
  getDashboardGuide,
  updateDashboardGuide,
  type DashboardGuideState,
  type UpdateDashboardGuidePayload,
} from "@/services/dashboardGuide.service";

import { getApiErrorMessage } from "@/lib/axios";
import {
  explainMetricService,
  getAiAccessService,
  hasAiFeature,
} from "@/services/ai.service";
import { AiAccess } from "@/types/ai.types";
import Button from "@/components/ui/Button";
import { metricGridClassName } from "@/lib/responsive";
import {
  Activity,
  CalendarDays,
  Flame,
  Percent,
  Plus,
  Rocket,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { driver } from "driver.js";
import "driver.js/dist/driver.css";

import { hints as createHints } from "driver.js/hints";
import "driver.js/dist/hints.css";

import { checklist } from "driver.js/checklist";
import "driver.js/dist/checklist.css";

type WorkflowPanel = "start" | "trade" | "account";

export default function DashboardOverview() {
  const dashboardRef = useRef<HTMLDivElement>(null);
  
  const [isMyDayOpen, setIsMyDayOpen] = useState(false);
  const [isNoTradeOpen, setIsNoTradeOpen] = useState(false);
  const [workflowPanel, setWorkflowPanel] = useState<WorkflowPanel>("start");
  const [aiAccess, setAiAccess] = useState<AiAccess | null>(null);
  const [metricExplain, setMetricExplain] = useState<string | null>(null);
  const [metricExplainLoading, setMetricExplainLoading] = useState(false);

  // --------------------------------------------------
  // STORES
  // --------------------------------------------------

  const user = useAuthStore((state) => state.user);

  const journals = useJournalStore((state) => state.journals);
  const journalStatus = useJournalStore((state) => state.journalStatus);
  const isJournalLoading = useJournalStore((state) => state.isLoading);
  const getUserJournals = useJournalStore((state) => state.getUserJournals);
  const getTodayJournalStatus = useJournalStore(
    (state) => state.getTodayJournalStatus,
  );
  const fetchCurrentUser = useAuthStore((state) => state.fetchCurrentUser);

  const analytics = useAnalyticsStore((state) => state.data);
  const fetchAnalytics = useAnalyticsStore((state) => state.fetchAnalytics);

  const accounts = useAccountsStore((state) => state.accounts);
  const selectedAccountId = useAccountsStore(
    (state) => state.selectedAccountId,
  );
  const fetchAccounts = useAccountsStore((state) => state.fetchAccounts);

  const goals = useGoalsStore((state) => state.goals);
  const fetchGoals = useGoalsStore((state) => state.fetchGoals);

  const brokerPositions = useBrokerStore((state) => state.positions);
  const fetchBrokerPositions = useBrokerStore((state) => state.fetchPositions);

  // --------------------------------------------------
  // SELECTED ACCOUNT
  // --------------------------------------------------

  const selectedAccount = getSelectedAccount(accounts, selectedAccountId);

  const accountJournals = useMemo(
    () => filterByAccount(journals, selectedAccount?._id),
    [journals, selectedAccount?._id],
  );

  const accountGoals = useMemo(
    () => filterByAccount(goals, selectedAccount?._id),
    [goals, selectedAccount?._id],
  );

  const accountBrokerPositions = useMemo(
    () =>
      brokerPositions.filter((position) => {
        if (!selectedAccount?._id) return true;

        const tradingAccount = position.tradingAccount;

        if (!tradingAccount) return false;

        if (typeof tradingAccount === "string") {
          return tradingAccount === selectedAccount._id;
        }

        return tradingAccount._id === selectedAccount._id;
      }),
    [brokerPositions, selectedAccount],
  );

  const liveBrokerPnl = useMemo(
    () =>
      accountBrokerPositions.reduce((total, position) => {
        const pnl =
          position.live?.netUnrealizedPnl ??
          position.live?.grossUnrealizedPnl ??
          position.live?.floatingProfitIndicative ??
          0;

        return total + Number(pnl || 0);
      }, 0),
    [accountBrokerPositions],
  );

  const dashboardAccount = useMemo(() => {
    if (!selectedAccount) return null;

    const balance = Number(selectedAccount.currentBalance || 0);

    return {
      ...selectedAccount,
      currentEquity: Number((balance + liveBrokerPnl).toFixed(2)),
    };
  }, [liveBrokerPnl, selectedAccount]);

  const currency =
    dashboardAccount?.accountCurrency ||
    dashboardAccount?.currency ||
    analytics?.currency ||
    "USD";

  // --------------------------------------------------
  // MY DAY WORKFLOW
  // --------------------------------------------------

  const openMyDayWorkflow = useCallback((hasJournalToday?: boolean) => {
    if (hasJournalToday) {
      setWorkflowPanel("trade");
    } else if (!selectedAccount || !isAccountInPlay(selectedAccount)) {
      setWorkflowPanel("account");
    } else {
      setWorkflowPanel("start");
    }

    setIsMyDayOpen(true);
  }, [selectedAccount]);

  // Keep the latest workflow handler available to the
  // checklist without recreating the Driver.js instances.
  const openMyDayWorkflowRef = useRef(openMyDayWorkflow);
  useEffect(() => {
    openMyDayWorkflowRef.current = openMyDayWorkflow;
  }, [openMyDayWorkflow]);

  const router = useRouter();
  const searchParams = useSearchParams();

  // Command palette deep-links: ?action=myday | no-trade
  useEffect(() => {
    const action = searchParams.get("action");
    if (!action) return;
    if (action === "myday") {
      openMyDayWorkflow(Boolean(journalStatus?.hasJournalToday));
    } else if (action === "no-trade") {
      setIsNoTradeOpen(true);
    }
    router.replace("/home/dashboard", { scroll: false });
  }, [searchParams, openMyDayWorkflow, journalStatus?.hasJournalToday, router]);

  // --------------------------------------------------
  // DRIVER.JS: PRODUCT TOUR, HINTS AND CHECKLIST
  // --------------------------------------------------

  
useEffect(() => {
  if (!user || typeof window === "undefined") return;

  const currentUser = user as {
    _id?: string;
    id?: string;
    email?: string;
  };

  const userKey =
    currentUser._id ?? currentUser.id ?? currentUser.email ?? "current-user";

  // These keys are retained only for migration and offline recovery.
  const storagePrefix = `juvo:dashboard-guide:v1:${userKey}`;
  const dismissedHintsKey = `${storagePrefix}:dismissed-hints`;
  const completedChecklistKey = `${storagePrefix}:completed-checklist`;
  const completedTourKey = `${storagePrefix}:tour-completed`;

  const readStringArray = (key: string): string[] => {
    try {
      const saved: unknown = JSON.parse(
        window.localStorage.getItem(key) ?? "[]",
      );

      return Array.isArray(saved)
        ? saved.filter((item): item is string => typeof item === "string")
        : [];
    } catch {
      return [];
    }
  };

  const readBoolean = (key: string): boolean => {
    try {
      return JSON.parse(window.localStorage.getItem(key) ?? "false") === true;
    } catch {
      return false;
    }
  };

  const removeBackup = (key: string) => {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Storage may be unavailable.
    }
  };

  let cancelled = false;
  let autoStartFrame: number | undefined;
  let destroyInstances: (() => void) | undefined;

  let canPersist = true;
  let saveQueue: Promise<void> = Promise.resolve();

  let dismissedHintIds = new Set<string>();
  let completedChecklistIds: string[] = [];
  let tourCompleted = false;

  // Keep a recovery copy only if the API cannot save progress.
  const writeLocalBackup = () => {
    try {
      window.localStorage.setItem(
        dismissedHintsKey,
        JSON.stringify([...dismissedHintIds]),
      );

      window.localStorage.setItem(
        completedChecklistKey,
        JSON.stringify(completedChecklistIds),
      );

      window.localStorage.setItem(
        completedTourKey,
        JSON.stringify(tourCompleted),
      );
    } catch {
      console.warn("Could not create a local dashboard-guide backup.");
    }
  };

  // Serialize writes so older requests cannot overwrite newer progress.
  const persistGuide = (payload: UpdateDashboardGuidePayload) => {
    if (!canPersist) {
      writeLocalBackup();
      return;
    }

    saveQueue = saveQueue
      .catch(() => undefined)
      .then(async () => {
        await updateDashboardGuide(payload);

        // Clear only the recovery copies confirmed by this request.
        if ("dismissedHints" in payload) {
          removeBackup(dismissedHintsKey);
        }

        if ("completedChecklist" in payload) {
          removeBackup(completedChecklistKey);
        }

        if ("tourCompleted" in payload) {
          removeBackup(completedTourKey);
        }
      })
      .catch((error) => {
        console.error("Could not save dashboard-guide progress:", error);

        writeLocalBackup();
      });
  };

  const initializeGuide = async () => {
    const legacyDismissed = readStringArray(dismissedHintsKey);
    const legacyCompleted = readStringArray(completedChecklistKey);
    const legacyTourCompleted = readBoolean(completedTourKey);

    let savedState: DashboardGuideState;

    // 1. Load the user's saved progress from MongoDB.
    try {
      savedState = await getDashboardGuide();
    } catch (error) {
      if (cancelled) return;

      console.error("Could not load dashboard-guide progress:", error);

      // Keep the guide usable during a temporary API outage.
      // Do not write potentially incomplete state to MongoDB.
      canPersist = false;

      savedState = {
        version: 1,
        dismissedHints: legacyDismissed,
        completedChecklist: legacyCompleted,
        tourCompleted: legacyTourCompleted,
        completedAt: null,
        updatedAt: null,
      };
    }

    if (cancelled) return;

    // 2. Migrate progress saved by the previous localStorage version.
    if (canPersist) {
      const serverDismissed = savedState.dismissedHints ?? [];
      const serverCompleted = savedState.completedChecklist ?? [];

      // Merge old progress with the server state instead of discarding it.
      const mergedDismissed = [
        ...new Set([...serverDismissed, ...legacyDismissed]),
      ];

      const mergedCompleted = [
        ...new Set([...serverCompleted, ...legacyCompleted]),
      ];

      const mergedTourCompleted =
        Boolean(savedState.tourCompleted) || legacyTourCompleted;

      const migration: UpdateDashboardGuidePayload = {};

      if (
        mergedDismissed.length !== serverDismissed.length ||
        mergedDismissed.some((id) => !serverDismissed.includes(id))
      ) {
        migration.dismissedHints = mergedDismissed;
      }

      if (
        mergedCompleted.length !== serverCompleted.length ||
        mergedCompleted.some((id) => !serverCompleted.includes(id))
      ) {
        migration.completedChecklist = mergedCompleted;
      }

      if (mergedTourCompleted && !savedState.tourCompleted) {
        migration.tourCompleted = true;
      }

      const hasLegacyProgress =
        legacyDismissed.length > 0 ||
        legacyCompleted.length > 0 ||
        legacyTourCompleted;

      if (hasLegacyProgress) {
        if (Object.keys(migration).length > 0) {
          try {
            savedState = await updateDashboardGuide(migration);
          } catch (error) {
            console.error(
              "Could not migrate local dashboard-guide progress:",
              error,
            );

            // Keep the merged state available without risking a
            // partial migration overwriting existing server progress.
            canPersist = false;

            savedState = {
              ...savedState,
              dismissedHints: mergedDismissed,
              completedChecklist: mergedCompleted,
              tourCompleted: mergedTourCompleted,
            };
          }
        }

        if (canPersist) {
          removeBackup(dismissedHintsKey);
          removeBackup(completedChecklistKey);
          removeBackup(completedTourKey);
        }
      }
    }

    if (cancelled) return;

    // 3. Initialize Driver.js from the saved state.
    dismissedHintIds = new Set(savedState.dismissedHints ?? []);
    completedChecklistIds = [...(savedState.completedChecklist ?? [])];
    tourCompleted = Boolean(savedState.tourCompleted);

    // 4. Guided dashboard tour.
    const tourSteps = [
      {
        element: "[data-tour='dashboard-metrics']",
        popover: {
          title: "Your performance at a glance",
          description:
            "Review your key trading metrics to understand how your account is performing.",
        },
      },
      {
        element: "[data-tour='account-summary']",
        popover: {
          title: "Your trading account",
          description:
            "Review your selected account, balance and available account information.",
        },
      },
      {
        element: "[data-tour='performance-chart']",
        popover: {
          title: "Track your progress",
          description:
            "Observe how your trading performance changes over time. Look for patterns rather than judging yourself by one trade.",
        },
      },
      {
        element: "[data-tour='recent-trades']",
        popover: {
          title: "Your recent trades",
          description:
            "Review your recent trading activity and revisit the decisions behind your results.",
        },
      },
      {
        element: "[data-tour='trading-goals']",
        popover: {
          title: "Stay focused on your goals",
          description:
            "Keep your trading objectives visible as you work towards them.",
        },
      },
      {
        element: "[data-tour='behavioral-insights']",
        popover: {
          title: "Understand your trading behaviour",
          description:
            "Explore behavioural insights that can help you recognise patterns in your trading decisions.",
        },
      },
      {
        element: "[data-tour='quick-actions']",
        popover: {
          title: "Your shortcuts",
          description:
            "Use these shortcuts to access important dashboard actions more quickly.",
        },
      },
    ];

    const tour = driver({
      showProgress: true,
      progressText: "{{current}} of {{total}}",

      nextBtnText: "Next",
      prevBtnText: "Back",
      doneBtnText: "Finish",

      allowClose: true,
      allowScroll: true,
      allowKeyboardControl: true,
      smoothScroll: true,
      skipMissingElement: true,

      overlayOpacity: 0.65,
      stagePadding: 8,
      popoverClass: "juvo-driver-popover",

      steps: tourSteps,

      // Driver.js lets us override the Next button behaviour.
      // Save completion only when the user finishes the final step.
      onNextClick: () => {
        if (!tour) return;

        const activeIndex = tour.getState().activeIndex;

        if (activeIndex === tourSteps.length - 1) {
          tourCompleted = true;

          persistGuide({
            tourCompleted: true,
          });

          tour.destroy();
          return;
        }

        tour.moveNext();
      },
    });

    const activeTour = tour;

    // 5. Interactive hints.
    const hintDefinitions = [
      {
        id: "metrics-hint",
        element: "[data-tour='dashboard-metrics']",
        popover: {
          title: "Your trading metrics",
          description:
            "Start here for a quick overview of your trading performance.",
        },
      },
      {
        id: "account-hint",
        element: "[data-tour='account-summary']",
        popover: {
          title: "Account overview",
          description:
            "Check your account information before reviewing your results.",
        },
      },
      {
        id: "chart-hint",
        element: "[data-tour='performance-chart']",
        popover: {
          title: "Performance over time",
          description:
            "Use your performance history to identify trends in your results.",
        },
      },
      {
        id: "insights-hint",
        element: "[data-tour='behavioral-insights']",
        popover: {
          title: "Trade with greater awareness",
          description:
            "Reflect on your habits and decisions to help build a more consistent trading process.",
        },
      },
      {
        id: "quick-actions-hint",
        element: "[data-tour='quick-actions']",
        popover: {
          title: "Your shortcuts",
          description: "Find frequently used dashboard actions here.",
        },
      },
    ];

    const productHints = createHints({
      buttonText: "Got it",
      popoverClass: "juvo-driver-popover",

      hints: hintDefinitions.filter((hint) => !dismissedHintIds.has(hint.id)),

      onDismiss: (_element, hint) => {
        if (!hint.id) return;

        dismissedHintIds.add(hint.id);

        persistGuide({
          dismissedHints: [...dismissedHintIds],
        });
      },
    });

    // 6. Persistent onboarding checklist.
    const guide = checklist({
      id: `juvo-dashboard-guide-${userKey}`,

      title: "JUVO Guide",
      description: "Complete these steps to get familiar with your dashboard.",

      launcherText: "JUVO Guide",
      progressText: "{{done}} of {{total}} complete",
      launcherProgressText: "{{done}}/{{total}}",

      completeTitle: "You're all set!",
      completeDescription: "You've completed the main dashboard introduction.",
      completeLauncherText: "Guide complete",

      items: [
        {
          id: "dashboard-tour",
          title: "Explore your dashboard",
          description: "Take a guided tour of the main dashboard sections.",
          tour: activeTour,
        },
        {
          id: "show-dashboard-tips",
          title: "Show dashboard tips",
          description: "Display helpful hints around your dashboard.",
          action: () => {
            productHints.show();
          },
        },
        {
          id: "open-my-day",
          title: "Open My Day",
          description: "Explore your daily trading workflow.",
          action: () => {
            openMyDayWorkflowRef.current();
          },
        },
      ],

      completed: completedChecklistIds,

      onProgress: ({ completed }) => {
        completedChecklistIds = [
          ...new Set(
            completed.filter(
              (item): item is string => typeof item === "string",
            ),
          ),
        ];

        persistGuide({
          completedChecklist: completedChecklistIds,
        });
      },
    });

    destroyInstances = () => {
      productHints.hide();
      guide.hide();
      activeTour.destroy();
    };

    guide.show();

    // 7. Auto-start after successful onboarding.
    try {
      if (window.localStorage.getItem("juvo:start-dashboard-tour") === "1") {
        autoStartFrame = window.requestAnimationFrame(() => {
          autoStartFrame = undefined;

          if (cancelled) return;

          try {
            window.localStorage.removeItem("juvo:start-dashboard-tour");
          } catch {
            // The guide can still be started manually.
          }

          activeTour.drive();
        });
      }
    } catch {
      // The user can start the tour from JUVO Guide instead.
    }
  };

  void initializeGuide().catch((error) => {
    console.error("Could not initialize the JUVO dashboard guide:", error);
  });

  return () => {
    cancelled = true;

    if (autoStartFrame !== undefined) {
      window.cancelAnimationFrame(autoStartFrame);
    }

    destroyInstances?.();
  };
}, [user]);


  // --------------------------------------------------
  // REFRESH DASHBOARD DATA
  // --------------------------------------------------

  const refreshWorkspace = () => {
    fetchAccounts().catch(() => undefined);
    getUserJournals().catch(() => undefined);
    getTodayJournalStatus().catch(() => undefined);
    fetchCurrentUser().catch(() => undefined);
    fetchGoals().catch(() => undefined);
    fetchBrokerPositions("open").catch(() => undefined);

    if (selectedAccount?._id) {
      fetchAnalytics(selectedAccount._id).catch(() => undefined);
    }
  };

  useEffect(() => {
    fetchAccounts().catch(() => undefined);
    getUserJournals().catch(() => undefined);
    getTodayJournalStatus().catch(() => undefined);
    fetchGoals().catch(() => undefined);
    fetchBrokerPositions("open").catch(() => undefined);
  }, [
    fetchAccounts,
    fetchBrokerPositions,
    fetchGoals,
    getTodayJournalStatus,
    getUserJournals,
  ]);

  useEffect(() => {
    if (!selectedAccount?._id) return;

    fetchAnalytics(selectedAccount._id).catch(() => undefined);
  }, [fetchAnalytics, selectedAccount?._id]);

  useEffect(() => {
    return animateDashboardEntrance(dashboardRef.current);
  }, []);

  // --------------------------------------------------
  // DASHBOARD METRICS
  // --------------------------------------------------

  const summary = analytics?.summary;
  const accountBalance = Number(dashboardAccount?.currentBalance);

  const netPnlValue =
    Number.isFinite(accountBalance) && accountBalance < 0
      ? accountBalance
      : Number(summary?.netPnl || 0);

  useEffect(() => {
    getAiAccessService()
      .then((response) => setAiAccess(response.data))
      .catch(() => undefined);
  }, []);

  const explainWinRate = async () => {
    if (!hasAiFeature(aiAccess, "explain_metrics")) {
      setMetricExplain("Upgrade to Pro or Super to explain metrics with Juvo AI.");
      return;
    }
    setMetricExplainLoading(true);
    setMetricExplain(null);
    try {
      const response = await explainMetricService({ metricKey: "winRate" });
      setMetricExplain(response.data.explanation);
    } catch (error) {
      setMetricExplain(
        getApiErrorMessage(error, "Juvo could not explain this metric."),
      );
    } finally {
      setMetricExplainLoading(false);
    }
  };

  const metrics = [
    {
      label: "Net P&L",
      value: formatMoney(netPnlValue, currency),
      change:
        Number.isFinite(accountBalance) && accountBalance < 0
          ? "Account balance below zero"
          : summary?.journals
            ? `${summary.journals} journaled days`
            : "No journals yet",
      tone: netPnlValue >= 0 ? ("profit" as const) : ("loss" as const),
      icon: TrendingUp,
    },
    {
      label: "Win Rate",
      value: `${formatNumber(summary?.winRate || 0, 1)}%`,
      change: `${summary?.wins || 0} wins / ${summary?.losses || 0} losses`,
      tone:
        (summary?.winRate || 0) >= 50
          ? ("profit" as const)
          : ("neutral" as const),
      icon: Percent,
      onExplain: () => {
        void explainWinRate();
      },
      explainLabel: metricExplainLoading ? "Explaining..." : "Explain",
    },
    {
      label: "Discipline",
      value: `${formatNumber(summary?.avgDiscipline || 0, 0)}%`,
      change: summary?.revengeDays
        ? `${summary.revengeDays} revenge-trade flags`
        : "No revenge-trade flags",
      tone:
        (summary?.avgDiscipline || 0) >= 70
          ? ("profit" as const)
          : ("neutral" as const),
      icon: TrendingDown,
    },
    {
      label: "Trades Logged",
      value: String(summary?.trades || 0),
      change: `${accountBrokerPositions.length} live cTrader positions`,
      tone: "neutral" as const,
      icon: Activity,
    },
  ];

  // --------------------------------------------------
  // DASHBOARD UI
  // --------------------------------------------------

  return (
    <div ref={dashboardRef} data-dashboard-main className="space-y-5 lg:space-y-6">
      <DashboardHeader onOpenMyDay={openMyDayWorkflow} />

      <EmailVerificationBanner />

      {/* Mobile dashboard heading + primary actions */}
      <div className="space-y-3 lg:hidden">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-500 dark:text-slate-400">
              Welcome back, {user?.fullName || "Trader"}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
              Dashboard
            </h1>
          </div>
          {(journalStatus?.streak?.currentStreak ||
            user?.stats?.currentJournalStreak ||
            0) > 0 ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gradient-to-r from-orange-500/15 to-amber-400/15 px-2.5 py-1 text-[11px] font-bold text-orange-700 dark:text-orange-300">
              <Flame size={12} className="fill-orange-500/30" aria-hidden />
              {journalStatus?.streak?.currentStreak ||
                user?.stats?.currentJournalStreak}
              d
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            className="h-11 min-w-0 flex-1 px-3 sm:flex-none sm:px-5"
            onClick={() =>
              openMyDayWorkflow(Boolean(journalStatus?.hasJournalToday))
            }
          >
            {journalStatus?.hasJournalToday ? (
              <Plus size={16} className="shrink-0" />
            ) : (
              <Rocket size={16} className="shrink-0" />
            )}
            <span className="truncate">
              {journalStatus?.hasJournalToday ? "Log trade" : "Start my day"}
            </span>
          </Button>
          <Link
            href="/home/calendar"
            className="grid h-11 w-11 place-items-center rounded-full border border-slate-200 bg-white text-slate-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300"
            aria-label="Open calendar"
          >
            <CalendarDays size={18} />
          </Link>
        </div>
      </div>

      <TodayJournalStatus
        status={journalStatus}
        loading={isJournalLoading}
        onOpenMyDay={openMyDayWorkflow}
        onLogTrade={() => openMyDayWorkflow(true)}
        onNoTradeDay={() => setIsNoTradeOpen(true)}
      />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(300px,360px)] xl:gap-6">
        <div className="order-2 space-y-5 xl:order-1">
          <div
            data-tour="dashboard-metrics"
            className={metricGridClassName}
          >
            {metrics.map((metric) => (
              <MetricCard key={metric.label} {...metric} />
            ))}
          </div>
          {metricExplain ? (
            <p className="rounded-2xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-slate-700 dark:border-primary/30 dark:bg-primary/10 dark:text-slate-200">
              {metricExplain}
            </p>
          ) : null}

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.9fr)]">
            <div data-tour="performance-chart" className="min-w-0">
              <PerformanceChart
                curve={analytics?.equityCurve}
                currency={currency}
              />
            </div>

            <div data-tour="recent-trades" className="min-w-0">
              <RecentTrades
                journals={accountJournals}
                currency={currency}
                brokerPositions={accountBrokerPositions}
              />
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div data-tour="trading-goals" className="min-w-0">
              <TradingGoals goals={accountGoals} />
            </div>

            <div data-tour="behavioral-insights" className="min-w-0">
              <BehavioralInsights insights={analytics?.insights} />
            </div>
          </div>
        </div>

        <div className="order-1 space-y-5 xl:order-2">
          <JournalStreakCard
            streak={journalStatus?.streak}
            loading={isJournalLoading && !journalStatus?.streak}
            onOpenJournal={() =>
              openMyDayWorkflow(Boolean(journalStatus?.hasJournalToday))
            }
          />

          <div data-tour="account-summary">
            <AccountSummary
              account={dashboardAccount}
              livePnl={liveBrokerPnl}
            />
          </div>

          <div data-tour="quick-actions">
            <QuickActions
              onOpenMyDay={openMyDayWorkflow}
              onOpenNoTradeDay={() => setIsNoTradeOpen(true)}
            />
          </div>
        </div>
      </div>

      <MyDayWorkflowModal
        isOpen={isMyDayOpen}
        initialPanel={workflowPanel}
        onClose={() => setIsMyDayOpen(false)}
        onJournalUpdated={refreshWorkspace}
      />

      <NoTradeDayModal
        isOpen={isNoTradeOpen}
        onClose={() => setIsNoTradeOpen(false)}
        tradingAccountId={selectedAccount?._id || null}
        onSaved={() => {
          refreshWorkspace();
        }}
      />
    </div>
  );
}
