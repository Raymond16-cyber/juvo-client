"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Check,
  CreditCard,
  ExternalLink,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import VerifyEmailGate from "@/components/auth/VerifyEmailGate";
import DashboardShell from "@/components/dashboard/DashboardShell";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import HistoryModal from "@/components/ui/HistoryModal";
import PageHeader from "@/components/ui/PageHeader";
import PaginatedCollection from "@/components/ui/PaginatedCollection";
import SlideToConfirm from "@/components/ui/SlideToConfirm";
import { getApiErrorMessage } from "@/lib/axios";
import { formatDate, formatMoney } from "@/lib/format";
import { useAuthStore } from "@/stores/auth.store";
import {
  cancelBillingSubscriptionService,
  getBillingManagementLinkService,
  getBillingOverviewService,
  initializeBillingCheckoutService,
  reconcileBillingService,
  validateBillingInvitationService,
  verifyBillingPaymentService,
} from "@/services/billing.service";
import type {
  BillingOverview,
  BillingPlan,
  BillingSubscription,
} from "@/types/billing.types";

const planDetails: Record<BillingPlan, { name: string; points: string[] }> = {
  free: {
    name: "Free",
    points: ["Daily journal", "Manual accounts", "Basic analytics"],
  },
  pro: {
    name: "Pro",
    points: ["Juvo AI chat", "Behavioural insights", "CSV / JSON export"],
  },
  super: {
    name: "Super",
    points: [
      "Everything in Pro",
      "Unlimited reviews",
      "Priority coaching context",
    ],
  },
};
const planRank: Record<BillingPlan, number> = { free: 0, pro: 1, super: 2 };
function money(amount?: number, currency?: string) {
  return typeof amount === "number" && currency
    ? formatMoney(amount / 100, currency)
    : "Configured at checkout";
}
function statusLabel(status?: string) {
  return status ? status.replaceAll("-", " ") : "Free";
}

export default function SubscriptionsPage() {
  const searchParams = useSearchParams();
  const authUser = useAuthStore((state) => state.user);
  const refreshUser = useAuthStore((state) => state.fetchCurrentUser);
  const [overview, setOverview] = useState<BillingOverview | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [invitationCode, setInvitationCode] = useState("");
  const [invitationOffer, setInvitationOffer] = useState<{
    discountPercent: number;
    expiresAt: string;
  } | null>(null);
  const [invitationBusy, setInvitationBusy] = useState(false);
  const [invitationError, setInvitationError] = useState("");
  const [billingHistoryOpen, setBillingHistoryOpen] = useState(false);
  const [billingHistoryVisible, setBillingHistoryVisible] = useState(10);
  const load = useCallback(async () => {
    const current = await getBillingOverviewService();
    setOverview(current);
    return current;
  }, []);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void load().catch((cause) => {
        if (!cancelled)
          setError(
            getApiErrorMessage(cause, "Unable to load billing details."),
          );
      });
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [load]);

  useEffect(() => {
    const reference = searchParams.get("reference");
    if (!reference) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setBusy("verify");
      setError("");
      void verifyBillingPaymentService(reference)
        .then(async (result) => {
          if (!cancelled)
            setNotice(
              result.data?.status === "success"
                ? "Payment verified. Your plan is now active."
                : "Payment is still pending. We will update your plan after Paystack confirms it.",
            );
          await Promise.all([load(), refreshUser()]);
        })
        .catch((cause) => {
          if (!cancelled)
            setError(
              getApiErrorMessage(
                cause,
                "We could not verify this payment yet.",
              ),
            );
        })
        .finally(() => {
          if (!cancelled) setBusy(null);
        });
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [load, refreshUser, searchParams]);

  async function checkout(plan: Exclude<BillingPlan, "free">) {
    if (
      activeSubscription?.status === "non-renewing" &&
      activeSubscription.plan !== plan &&
      !window.confirm(
        `Switch to ${planDetails[plan].name} now? This starts its billing period immediately; unused time on ${planDetails[activeSubscription.plan].name} is not credited.`,
      )
    )
      return;
    setBusy(plan);
    setError("");
    setNotice("");
    try {
      const result = await initializeBillingCheckoutService(
        plan,
        invitationOffer ? invitationCode.trim() : undefined,
      );
      window.location.assign(result.authorizationUrl);
    } catch (cause) {
      setError(getApiErrorMessage(cause, "Unable to start checkout."));
      setBusy(null);
    }
  }

  async function applyInvitationCode() {
    const code = invitationCode.trim();
    if (!code) return;
    setInvitationBusy(true);
    setInvitationError("");
    setInvitationOffer(null);
    try {
      setInvitationOffer(await validateBillingInvitationService(code));
    } catch (cause) {
      setInvitationError(
        getApiErrorMessage(
          cause,
          "This invitation code is invalid or expired.",
        ),
      );
    } finally {
      setInvitationBusy(false);
    }
  }

  async function reconcile() {
    setBusy("reconcile");
    setError("");
    try {
      setOverview(await reconcileBillingService());
      await refreshUser();
      setNotice("Billing status refreshed from Paystack.");
    } catch (cause) {
      setError(getApiErrorMessage(cause, "Unable to refresh billing status."));
    } finally {
      setBusy(null);
    }
  }

  async function cancel(subscription: BillingSubscription) {
    setBusy(subscription.id);
    setError("");
    try {
      await cancelBillingSubscriptionService(subscription.id);
      await Promise.all([load(), refreshUser()]);
      setNotice(
        "Renewal cancelled. Your current paid access remains available until its expiry.",
      );
    } catch (cause) {
      setError(getApiErrorMessage(cause, "Unable to cancel renewal."));
    } finally {
      setBusy(null);
    }
  }

  async function manage(subscription: BillingSubscription) {
    setBusy(`manage-${subscription.id}`);
    setError("");
    try {
      window.location.assign(
        (await getBillingManagementLinkService(subscription.id)).url,
      );
    } catch (cause) {
      setError(
        getApiErrorMessage(
          cause,
          "Unable to open Paystack subscription management.",
        ),
      );
      setBusy(null);
    }
  }

  const currentPlan =
    overview?.current?.plan || authUser?.subscription?.plan || "free";
  const activeSubscription = overview?.subscriptions.find((subscription) =>
    ["active", "non-renewing", "past-due"].includes(subscription.status),
  );

  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader
          eyebrow="General"
          title="Subscriptions"
          description="Manage your JUVO plan through secure Paystack checkout. Your journal and trade data stay yours on every tier."
        />
        {error && (
          <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="text-sm text-cyan-800 dark:text-primary">
            {notice}
          </p>
        )}
        <VerifyEmailGate
          featureLabel="billing and subscriptions"
          description="Start checkout, apply invitations, and manage paid plans after your email is verified."
        >
          <div className="space-y-6">
        <section className="flex flex-col gap-3 border-y border-slate-200 py-4 dark:border-white/10 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-950 dark:text-white">
              Current plan: {planDetails[currentPlan].name}
            </p>
            <p className="juvo-break-words mt-1 text-sm text-slate-500 dark:text-slate-400">
              Status:{" "}
              {statusLabel(
                overview?.current?.status || authUser?.subscription?.status,
              )}
              {overview?.current?.expiresAt
                ? ` - Access until ${formatDate(overview.current.expiresAt, { month: "short", day: "numeric", year: "numeric" })}`
                : ""}
            </p>
          </div>
          <Button
            className="w-full shrink-0 sm:w-auto"
            variant="ghost"
            disabled={!!busy}
            onClick={() => void reconcile()}
          >
            {busy === "reconcile" ? (
              <LoaderCircle size={16} className="animate-spin" />
            ) : (
              <RefreshCw size={16} />
            )}
            Refresh billing
          </Button>
        </section>
        {overview && !overview.enabled && (
          <Card className="p-5">
            <p className="font-semibold text-slate-950 dark:text-white">
              Payments are not configured yet
            </p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Your current access is unchanged. An administrator needs to add
              the Paystack plan configuration before checkout can begin.
            </p>
          </Card>
        )}
        {overview?.enabled ? (
          <Card className="p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-950 dark:text-white">
                  Early-access invitation
                </p>
                <p className="mt-1 max-w-xl text-sm text-slate-500 dark:text-slate-400">
                  Apply your invitation for 40% off the first successful
                  qualifying payment only. Future billing periods use the normal
                  plan price.
                </p>
              </div>
              <div className="flex w-full min-w-0 gap-2 sm:max-w-sm">
                <input
                  className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm uppercase text-slate-900 outline-none focus:border-primary dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                  value={invitationCode}
                  onChange={(event) => {
                    setInvitationCode(event.target.value.toUpperCase());
                    setInvitationOffer(null);
                    setInvitationError("");
                  }}
                  placeholder="Invitation code"
                  aria-label="Invitation code"
                />
                <Button
                  className="shrink-0"
                  variant="ghost"
                  onClick={() => void applyInvitationCode()}
                  disabled={invitationBusy || !invitationCode.trim()}
                >
                  {invitationBusy ? (
                    <LoaderCircle size={16} className="animate-spin" />
                  ) : (
                    "Apply"
                  )}
                </Button>
              </div>
            </div>
            {invitationOffer ? (
              <p
                role="status"
                className="mt-3 text-sm text-emerald-700 dark:text-emerald-300"
              >
                Invitation applied. The 40% discount is used once after payment
                succeeds.
              </p>
            ) : null}
            {invitationError ? (
              <p
                role="alert"
                className="mt-3 text-sm text-rose-700 dark:text-rose-300"
              >
                {invitationError}
              </p>
            ) : null}
          </Card>
        ) : null}
        <div className="grid gap-4 lg:grid-cols-3">
          {(["free", "pro", "super"] as const).map((plan) => {
            const details = planDetails[plan];
            const option = overview?.plans.find((item) => item.plan === plan);
            const current = currentPlan === plan;
            const isDowngrade = planRank[plan] < planRank[currentPlan];
            return (
              <Card
                key={plan}
                className={`min-w-0 p-4 sm:p-6 ${current ? "ring-2 ring-primary" : ""}`}
              >
                <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                  {details.name}
                </p>
                <p className="mt-2 break-words text-2xl font-bold text-slate-950 sm:text-3xl dark:text-white">
                  {plan === "free" ? (
                    "Free"
                  ) : invitationOffer && option?.amount && option.currency ? (
                    <span className="flex flex-col">
                      <span className="text-sm font-medium text-slate-400 line-through">
                        {money(option.amount, option.currency)}
                      </span>
                      <span>
                        {money(
                          Math.floor(
                            (option.amount *
                              (100 - invitationOffer.discountPercent)) /
                              100,
                          ),
                          option.currency,
                        )}
                      </span>
                    </span>
                  ) : (
                    money(option?.amount, option?.currency)
                  )}
                  <span className="text-sm font-medium text-slate-400">
                    {plan === "free" ? "" : " / mo"}
                  </span>
                </p>
                <ul className="mt-5 space-y-2 text-sm text-slate-600 dark:text-slate-300">
                  {details.points.map((point) => (
                    <li key={point} className="flex items-start gap-2">
                      <Check size={16} className="mt-0.5 shrink-0 text-primary" />
                      <span className="min-w-0">{point}</span>
                    </li>
                  ))}
                </ul>
                {plan === "free" ? (
                  <Button className="mt-6 w-full whitespace-normal" variant="ghost" disabled>
                    {current
                      ? "Current plan"
                      : "Available after paid access expires"}
                  </Button>
                ) : (
                  <Button
                    className="mt-6 w-full whitespace-normal"
                    disabled={current || !!busy || !option?.available}
                    onClick={() => void checkout(plan)}
                  >
                    {busy === plan ? (
                      <LoaderCircle size={16} className="animate-spin" />
                    ) : (
                      <CreditCard size={16} />
                    )}
                    {current
                      ? "Current plan"
                      : option?.available
                        ? `${isDowngrade ? "Downgrade" : "Upgrade"} to ${details.name}`
                        : "Unavailable"}
                  </Button>
                )}
              </Card>
            );
          })}
        </div>
        <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div>
            <h2 className="text-base font-semibold text-slate-950 dark:text-white">
              Subscription
            </h2>
            {activeSubscription ? (
              <div className="mt-3 border-t border-slate-200 py-4 dark:border-white/10">
                <p className="text-sm font-medium text-slate-950 dark:text-white">
                  {planDetails[activeSubscription.plan].name}  - {" "}
                  {statusLabel(activeSubscription.status)}
                </p>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {activeSubscription.currentPeriodEnd
                    ? `Next renewal or expiry: ${formatDate(activeSubscription.currentPeriodEnd, { month: "short", day: "numeric", year: "numeric" })}`
                    : "Paystack will provide the next renewal date shortly."}
                </p>
                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                  <Button
                    variant="ghost"
                    disabled={!!busy}
                    onClick={() => void manage(activeSubscription)}
                  >
                    {busy === `manage-${activeSubscription.id}` ? (
                      <LoaderCircle size={16} className="animate-spin" />
                    ) : (
                      <ExternalLink size={16} />
                    )}
                    Manage payment method
                  </Button>
                  {activeSubscription.status === "active" && (
                    <div className="w-full max-w-sm">
                      <SlideToConfirm
                        tone="danger"
                        label="Slide to cancel renewal"
                        confirmLabel="Release to cancel renewal"
                        disabled={!!busy}
                        onConfirm={() => cancel(activeSubscription)}
                      />
                      <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                        Paid access stays until the listed expiry; only future renewal stops.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                No active Paystack subscription.
              </p>
            )}
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-950 dark:text-white">
              Billing history
            </h2>
            {overview?.payments.length ? (
              <div className="mt-3">
                <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">
                  {overview.payments.length} payments - 5 per page
                </p>
                <PaginatedCollection
                  items={overview.payments}
                  itemsPerPage={5}
                  getKey={(payment) => payment.id}
                  listClassName="divide-y divide-border border-y border-border"
                  renderItem={(payment) => (
                    <div className="flex min-w-0 items-center justify-between gap-3 py-2.5 text-sm">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-950 dark:text-white">
                          {planDetails[payment.plan].name}  - {" "}
                          {money(payment.expectedAmount, payment.currency)}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {payment.createdAt
                            ? formatDate(payment.createdAt, {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })
                            : ""}
                        </p>
                      </div>
                      <span className="shrink-0 capitalize text-slate-600 dark:text-slate-300">
                        {payment.status}
                      </span>
                    </div>
                  )}
                />
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                No Paystack payments yet.
              </p>
            )}
          </div>
        </section>
        <p className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <ShieldCheck size={15} />
          Payment card details are handled by Paystack, never JUVO.
        </p>
          </div>
        </VerifyEmailGate>
      </div>

      <HistoryModal
        open={billingHistoryOpen}
        title="Full billing history"
        eyebrow="Billing"
        onClose={() => setBillingHistoryOpen(false)}
        hasMore={
          Boolean(overview?.payments?.length) &&
          billingHistoryVisible < (overview?.payments.length || 0)
        }
        onLoadMore={() =>
          setBillingHistoryVisible((current) =>
            Math.min(current + 10, overview?.payments.length || current),
          )
        }
      >
        <div className="divide-y divide-slate-200 overflow-hidden rounded-card border border-border dark:divide-white/10 dark:border-white/10">
          {(overview?.payments || [])
            .slice(0, billingHistoryVisible)
            .map((payment) => (
              <div
                key={payment.id}
                className="flex min-w-0 items-center justify-between gap-3 px-3 py-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-950 dark:text-white">
                    {planDetails[payment.plan].name}  - {" "}
                    {money(payment.expectedAmount, payment.currency)}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {payment.createdAt
                      ? formatDate(payment.createdAt, {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })
                      : ""}
                  </p>
                </div>
                <span className="shrink-0 capitalize text-slate-600 dark:text-slate-300">
                  {payment.status}
                </span>
              </div>
            ))}
        </div>
      </HistoryModal>
    </DashboardShell>
  );
}
