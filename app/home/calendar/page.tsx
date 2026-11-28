"use client";

import DashboardShell from "@/components/dashboard/DashboardShell";
import Card from "@/components/ui/Card";
import PageHeader from "@/components/ui/PageHeader";
import {
  filterByAccount,
  getJournalNativePnlByCurrency,
  getSelectedAccount,
} from "@/lib/account";
import { formatMoney, pnlClass } from "@/lib/format";
import { filterControlClassName } from "@/lib/responsive";
import { controlClassName } from "@/lib/ui";
import { useAccountsStore } from "@/stores/accounts.store";
import { useJournalStore } from "@/stores/journal.store";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

const ALL_ACCOUNTS = "all";

function toDateKey(value: Date) {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function CalendarPage() {
  const journals = useJournalStore((state) => state.journals);
  const getUserJournals = useJournalStore((state) => state.getUserJournals);
  const accounts = useAccountsStore((state) => state.accounts);
  const selectedAccountId = useAccountsStore(
    (state) => state.selectedAccountId,
  );
  const fetchAccounts = useAccountsStore((state) => state.fetchAccounts);
  const [accountFilter, setAccountFilter] = useState(ALL_ACCOUNTS);
  const selectedAccount =
    accountFilter === ALL_ACCOUNTS
      ? null
      : getSelectedAccount(accounts, accountFilter || selectedAccountId);
  const currency =
    selectedAccount?.accountCurrency || selectedAccount?.currency || "USD";
  const [cursor, setCursor] = useState(() => new Date());

  useEffect(() => {
    fetchAccounts().catch(() => undefined);
    getUserJournals().catch(() => undefined);
  }, [fetchAccounts, getUserJournals]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDay = new Date(year, month, 1);
  const startWeekday = firstDay.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const byDate = useMemo(() => {
    const map = new Map<string, typeof journals>();
    const scopedJournals =
      accountFilter === ALL_ACCOUNTS
        ? journals
        : filterByAccount(journals, accountFilter);

    scopedJournals.forEach((journal) => {
      const key = toDateKey(new Date(journal.journalDate));
      const current = map.get(key) || [];
      current.push(journal);
      map.set(key, current);
    });
    return map;
  }, [journals, accountFilter]);

  const cells = Array.from(
    { length: startWeekday + daysInMonth },
    (_, index) => {
      if (index < startWeekday) return null;
      return index - startWeekday + 1;
    },
  );

  return (
    <DashboardShell>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Calendar"
          title="Juvo Calendar"
          description="See which days you journaled across all accounts, or filter to one account."
          actions={
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
              <label className={filterControlClassName}>
                <span className="sr-only">Calendar account filter</span>
                <select
                  className={`${controlClassName} h-11 text-xs sm:h-10`}
                  value={accountFilter}
                  onChange={(event) => setAccountFilter(event.target.value)}
                  aria-label="Filter calendar by account"
                >
                  <option value={ALL_ACCOUNTS}>All accounts</option>
                  {accounts.map((account) => (
                    <option key={account._id} value={account._id}>
                      {account.accountName}  - {" "}
                      {account.accountCurrency || account.currency}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex items-center justify-between gap-2 sm:justify-start">
                <button
                  type="button"
                  className="grid h-11 w-11 place-items-center rounded-full border border-slate-200 dark:border-white/10"
                  onClick={() => setCursor(new Date(year, month - 1, 1))}
                  aria-label="Previous month"
                >
                  <ChevronLeft size={18} />
                </button>
                <p className="min-w-0 flex-1 text-center text-sm font-bold text-slate-950 dark:text-white sm:min-w-36 sm:flex-none">
                  {cursor.toLocaleString("en", {
                    month: "short",
                    year: "numeric",
                  })}
                </p>
                <button
                  type="button"
                  className="grid h-11 w-11 place-items-center rounded-full border border-slate-200 dark:border-white/10"
                  onClick={() => setCursor(new Date(year, month + 1, 1))}
                  aria-label="Next month"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          }
        />

        <Card className="overflow-hidden p-3 sm:p-5">
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold uppercase tracking-wide text-slate-400 sm:gap-2 sm:text-xs">
            {["S", "M", "T", "W", "T", "F", "S"].map((day, index) => (
              <div key={`${day}-${index}`} className="py-1 sm:py-2">
                <span className="sm:hidden">{day}</span>
                <span className="hidden sm:inline">
                  {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][index]}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1 sm:mt-2 sm:gap-2">
            {cells.map((day, index) => {
              if (!day) return <div key={`empty-${index}`} />;
              const key = toDateKey(new Date(year, month, day));
              const dayJournals = byDate.get(key) || [];
              const first = dayJournals[0];
              const dailyPnl = dayJournals.reduce<
                Array<{ currency: string; value: number }>
              >((totals, journal) => {
                for (const item of getJournalNativePnlByCurrency(
                  journal,
                  currency,
                )) {
                  const existing = totals.find(
                    (entry) => entry.currency === item.currency,
                  );
                  if (existing) existing.value += item.value;
                  else totals.push({ ...item });
                }
                return totals;
              }, []);

              const inner = (
                <div
                  className={`min-h-14 min-w-0 rounded-xl border p-1.5 text-left sm:min-h-24 sm:rounded-2xl sm:p-3 ${
                    dayJournals.length
                      ? "border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/[0.04]"
                      : "border-transparent bg-transparent"
                  }`}
                >
                  <p className="text-xs font-bold text-slate-950 dark:text-white sm:text-sm">
                    {day}
                  </p>
                  {dayJournals.length ? (
                    <>
                      <div className="mt-1 space-y-0.5 sm:mt-2 sm:space-y-1">
                        {dailyPnl.slice(0, 1).map((item) => (
                          <p
                            key={item.currency}
                            className={`truncate text-[10px] font-semibold sm:text-xs ${pnlClass(item.value)}`}
                          >
                            {formatMoney(item.value, item.currency)}
                          </p>
                        ))}
                      </div>
                      <p className="mt-0.5 hidden text-[11px] text-slate-500 dark:text-slate-400 sm:mt-1 sm:block">
                        {dayJournals.reduce(
                          (total, journal) =>
                            total + (journal.tradesCount || 0),
                          0,
                        )}{" "}
                        trades
                      </p>
                    </>
                  ) : null}
                </div>
              );

              return first ? (
                <Link key={key} href={`/home/journal/${first._id}`}>
                  {inner}
                </Link>
              ) : (
                <div key={key}>{inner}</div>
              );
            })}
          </div>
        </Card>
      </div>
    </DashboardShell>
  );
}
