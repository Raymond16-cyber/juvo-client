"use client";

import JournalAttachPicker from "@/components/ai/JournalAttachPicker";
import MarkdownMessage from "@/components/ai/MarkdownMessage";
import PlanSuggestionCard from "@/components/ai/PlanSuggestionCard";
import DashboardShell from "@/components/dashboard/DashboardShell";
import Button from "@/components/ui/Button";
import { getApiErrorMessage } from "@/lib/axios";
import { controlClassName } from "@/lib/ui";
import {
  chatWithJuvoService,
  deleteConversationsService,
  getAiAccessService,
  getConversationService,
  hasAiFeature,
  listConversationsService,
  startAiTrialService,
} from "@/services/ai.service";
import { AiAccess, AiConversationSummary, AiMessage } from "@/types/ai.types";
import {
  BookOpenText,
  Bot,
  Check,
  ChevronDown,
  Clock3,
  Copy,
  LockKeyhole,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  Trash,
  UserRound,
  X,
} from "lucide-react";
import Link from "next/link";
import {
  FormEvent,
  KeyboardEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

const prompts = [
  "What process leak shows up most in my last journals?",
  "Help me write a pre-market note for today.",
  "Where am I most likely to revenge trade?",
  "Review my risk and size discipline.",
];

const NEAR_BOTTOM_PX = 96;
const LAST_CONVERSATION_KEY = "juvo.ai.lastConversationId";
const NEW_CHAT_SENTINEL = "new";

function readLastConversationPreference() {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(LAST_CONVERSATION_KEY);
  } catch {
    return null;
  }
}

function writeLastConversationId(id: string | null | undefined) {
  if (typeof window === "undefined") return;
  try {
    if (!id) {
      window.localStorage.removeItem(LAST_CONVERSATION_KEY);
      return;
    }
    window.localStorage.setItem(LAST_CONVERSATION_KEY, id);
  } catch {
    // Persistence is a convenience; chat still works without it.
  }
}

function markNewChatPreference() {
  writeLastConversationId(NEW_CHAT_SENTINEL);
}

function isNearBottom(element: HTMLElement) {
  return (
    element.scrollHeight - element.scrollTop - element.clientHeight <
    NEAR_BOTTOM_PX
  );
}

function getTrialTimeLeft(expiresAt?: string | null) {
  if (!expiresAt) return "";
  const remaining = new Date(expiresAt).getTime() - Date.now();
  if (remaining <= 0) return "Trial ended";
  const hours = Math.ceil(remaining / (60 * 60 * 1000));
  if (hours < 24) return `${hours}h left`;
  return `${Math.ceil(hours / 24)} days left`;
}

function getApiErrorCode(error: unknown) {
  if (typeof error !== "object" || error === null || !("response" in error)) {
    return null;
  }

  const data = (error as { response?: { data?: unknown } }).response?.data;
  if (typeof data !== "object" || data === null) {
    return null;
  }

  const code = (data as { code?: unknown }).code;
  return typeof code === "string" ? code : null;
}

export default function JuvoAIChatPage() {
  const [access, setAccess] = useState<AiAccess | null>(null);
  const [accessLoading, setAccessLoading] = useState(true);
  const [trialStarting, setTrialStarting] = useState(false);
  const [conversations, setConversations] = useState<AiConversationSummary[]>(
    [],
  );
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showJump, setShowJump] = useState(false);
  const [threadsOpen, setThreadsOpen] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState<number | null>(null);
  const [isSelectingConversations, setIsSelectingConversations] =
    useState(false);
  const [selectedConversationIds, setSelectedConversationIds] = useState<
    string[]
  >([]);
  const [isDeletingConversations, setIsDeletingConversations] = useState(false);
  const [journalPickerOpen, setJournalPickerOpen] = useState(false);
  const [attachedJournalIds, setAttachedJournalIds] = useState<string[]>([]);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const stickToBottomRef = useRef(true);
  const restoreAttemptedRef = useRef(false);
  const canUseAi = Boolean(access?.hasAccess);
  const canAskJournal =
    canUseAi && hasAiFeature(access, "ask_your_journal");
  const trialStatus = access?.trial.status || "available";
  const trialLabel =
    access?.source === "trial" ? getTrialTimeLeft(access.trial.expiresAt) : "";

  const loadConversations = useCallback(async () => {
    if (!canUseAi) return [] as AiConversationSummary[];
    try {
      const response = await listConversationsService();
      setConversations(response.data);
      return response.data;
    } catch {
      // Empty history is a valid first-run state.
      return [] as AiConversationSummary[];
    }
  }, [canUseAi]);

  const loadAccess = async () => {
    setAccessLoading(true);
    try {
      const response = await getAiAccessService();
      setAccess(response.data);
    } catch (accessError) {
      setError(
        getApiErrorMessage(
          accessError,
          "Juvo could not check AI access. Try again in a moment.",
        ),
      );
    } finally {
      setAccessLoading(false);
    }
  };

  const startTrial = async () => {
    setTrialStarting(true);
    setError(null);
    try {
      const response = await startAiTrialService();
      setAccess(response.data);
    } catch (trialError) {
      setError(
        getApiErrorMessage(
          trialError,
          "Juvo could not start your trial. Try again in a moment.",
        ),
      );
    } finally {
      setTrialStarting(false);
    }
  };

  const scrollToLatest = (smooth = true) => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    scroller.scrollTo({
      top: scroller.scrollHeight,
      behavior: smooth ? "smooth" : "auto",
    });
    stickToBottomRef.current = true;
    setShowJump(false);
  };

  useEffect(() => {
    queueMicrotask(() => {
      void loadAccess();
    });
  }, []);

  const openConversation = useCallback(
    async (id: string) => {
      if (!canUseAi) return;
      setConversationId(id);
      writeLastConversationId(id);
      setThreadsOpen(false);
      stickToBottomRef.current = true;
      try {
        const response = await getConversationService(id);
        setMessages(response.data.messages || []);
        setError(null);
      } catch (openError) {
        writeLastConversationId(null);
        setConversationId(undefined);
        setMessages([]);
        setError(
          getApiErrorMessage(
            openError,
            "Juvo could not open that conversation.",
          ),
        );
      }
    },
    [canUseAi],
  );

  useEffect(() => {
    if (!canUseAi) return;
    queueMicrotask(() => {
      void (async () => {
        const list = await loadConversations();
        if (restoreAttemptedRef.current) return;
        restoreAttemptedRef.current = true;

        const saved = readLastConversationPreference();
        if (saved === NEW_CHAT_SENTINEL) {
          return;
        }

        const savedStillExists = saved
          ? list.some((conversation) => conversation._id === saved)
          : false;
        // Prefer the last open thread. If nothing was saved yet, open the newest.
        const targetId = savedStillExists ? saved : saved ? null : list[0]?._id;

        if (targetId) {
          await openConversation(targetId);
        } else if (saved) {
          writeLastConversationId(null);
          if (list[0]?._id) {
            await openConversation(list[0]._id);
          }
        }
      })();
    });
  }, [canUseAi, loadConversations, openConversation]);

  useEffect(() => {
    if (!stickToBottomRef.current) {
      const scroller = scrollerRef.current;
      if (scroller) setShowJump(!isNearBottom(scroller));
      return;
    }
    scrollToLatest(true);
  }, [messages, isLoading]);

  const handleScroll = () => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const atBottom = isNearBottom(scroller);
    stickToBottomRef.current = atBottom;
    setShowJump(!atBottom);
  };

  const startNew = () => {
    setConversationId(undefined);
    markNewChatPreference();
    setMessages([]);
    setError(null);
    setThreadsOpen(false);
    stickToBottomRef.current = true;
  };

  const toggleConversationSelection = (id: string) => {
    setSelectedConversationIds((current) =>
      current.includes(id)
        ? current.filter((conversationId) => conversationId !== id)
        : [...current, id],
    );
  };

  const startConversationSelection = () => {
    setIsSelectingConversations(true);
    setSelectedConversationIds([]);
  };

  const cancelConversationSelection = () => {
    setIsSelectingConversations(false);
    setSelectedConversationIds([]);
  };

  const deleteSelectedConversations = async () => {
    if (!selectedConversationIds.length || isDeletingConversations) return;
    const count = selectedConversationIds.length;
    if (
      !window.confirm(
        `Delete ${count} conversation${count === 1 ? "" : "s"}? This cannot be undone.`,
      )
    ) {
      return;
    }

    setIsDeletingConversations(true);
    setError(null);
    try {
      await deleteConversationsService(selectedConversationIds);
      if (conversationId && selectedConversationIds.includes(conversationId)) {
        setConversationId(undefined);
        writeLastConversationId(null);
        setMessages([]);
      }
      cancelConversationSelection();
      const remaining = await loadConversations();
      if (
        conversationId &&
        selectedConversationIds.includes(conversationId) &&
        remaining[0]?._id
      ) {
        await openConversation(remaining[0]._id);
      }
    } catch (deleteError) {
      setError(
        getApiErrorMessage(
          deleteError,
          "Juvo could not delete the selected conversations.",
        ),
      );
    } finally {
      setIsDeletingConversations(false);
    }
  };

  const sendMessage = async (text: string) => {
    const content = text.trim();
    if (!content || isLoading || !canUseAi) return;

    const journalIds =
      canAskJournal && attachedJournalIds.length
        ? attachedJournalIds
        : undefined;

    setInput("");
    setError(null);
    stickToBottomRef.current = true;
    setMessages((current) => [...current, { role: "user", content }]);
    setIsLoading(true);
    requestAnimationFrame(() => scrollToLatest(true));

    try {
      const response = await chatWithJuvoService({
        message: content,
        conversationId,
        journalIds,
      });
      setConversationId(response.data.conversationId);
      writeLastConversationId(response.data.conversationId);
      stickToBottomRef.current = true;
      setMessages(response.data.messages);
      await loadConversations();
    } catch (sendError) {
      const code = getApiErrorCode(sendError);
      if (
        code === "JUVO_AI_ACCESS_REQUIRED" ||
        code === "ENTITLEMENT_REQUIRED" ||
        code === "AI_USAGE_LIMIT"
      ) {
        await loadAccess();
        if (code === "ENTITLEMENT_REQUIRED" || code === "AI_USAGE_LIMIT") {
          setError(
            getApiErrorMessage(
              sendError,
              "Upgrade your plan or wait for next month's AI quota.",
            ),
          );
          return;
        }
      }
      setError(
        getApiErrorMessage(
          sendError,
          "Juvo could not reply. Try again in a moment.",
        ),
      );
    } finally {
      setIsLoading(false);
    }
  };

  const accessPanel = (
    <div className="flex min-h-0 flex-1 items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center dark:border-white/10 dark:bg-white/[0.04] sm:p-6">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-border bg-slate-50 text-slate-600 dark:bg-white/[0.04] dark:text-slate-300">
          {trialStatus === "expired" ? (
            <LockKeyhole size={22} />
          ) : (
            <Sparkles size={22} />
          )}
        </div>
        <h2 className="mt-4 text-xl font-bold text-slate-950 dark:text-white">
          {trialStatus === "expired"
            ? "Juvo AI is locked"
            : "Try Juvo AI for 3 days"}
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500 dark:text-slate-400">
          {trialStatus === "expired"
            ? "Your free JUVO AI trial has ended. Upgrade to Pro or Super to keep using the process coach."
            : "Start a one-time trial when you are ready. It only unlocks JUVO AI, not the full Pro plan."}
        </p>
        <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
          {trialStatus === "available" ? (
            <Button onClick={startTrial} disabled={trialStarting}>
              <Sparkles size={16} />
              {trialStarting ? "Starting..." : "Start 3-Day Free Trial"}
            </Button>
          ) : null}
          <Link
            href="/home/general/subscriptions"
            className="inline-flex items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:hover:bg-white/10"
          >
            Upgrade
          </Link>
        </div>
        {error ? (
          <p className="mt-4 text-sm text-rose-700 dark:text-rose-300">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendMessage(input);
  };

  const handleComposerKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "\\" && canAskJournal) {
      event.preventDefault();
      setJournalPickerOpen(true);
      return;
    }
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendMessage(input);
    }
  };

  const copyMessage = async (content: string, index: number) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMessage(index);
      window.setTimeout(
        () =>
          setCopiedMessage((current) => (current === index ? null : current)),
        1600,
      );
    } catch {
      // Copy support is an enhancement; the conversation remains fully usable without it.
    }
  };

  const conversationList = (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        className={`flex gap-3 ${
          isSelectingConversations ? "flex-col" : "items-center justify-between"
        }`}
      >
        <div>
          <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
            Juvo AI
          </p>
          <h2 className="mt-1 text-lg font-bold text-slate-950 dark:text-white">
            Conversations
          </h2>
        </div>

        {isSelectingConversations ? (
          <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
            <span className="mr-auto text-xs font-semibold text-slate-500 dark:text-slate-400">
              {selectedConversationIds.length} selected
            </span>
            <Button
              variant="ghost"
              className="h-10 shrink-0 px-3"
              onClick={cancelConversationSelection}
              disabled={isDeletingConversations}
              aria-label="Cancel conversation selection"
              title="Cancel"
            >
              <X size={16} />
            </Button>
            <Button
              variant="ghost"
              className="h-10 shrink-0 px-3 text-rose-600 dark:text-rose-300"
              onClick={() => void deleteSelectedConversations()}
              disabled={
                !selectedConversationIds.length || isDeletingConversations
              }
              aria-label="Delete selected conversations"
              title="Delete selected conversations"
            >
              <Trash size={16} />
              <span className="hidden sm:inline">
                {isDeletingConversations ? "Deleting" : "Delete"}
              </span>
            </Button>
          </div>
        ) : (
          <div className="flex flex-row justify-center gap-3">
            <Button variant="ghost" className="h-10 px-3" onClick={startNew}>
              <Plus size={16} />
              <span className="sr-only">Start new conversation</span>
            </Button>
            <Button
              variant="ghost"
              className="h-10 px-3 text-rose-600 dark:text-rose-300"
              onClick={startConversationSelection}
              disabled={!conversations.length}
              aria-label="Select conversations to delete"
              title="Delete conversations"
            >
              <Trash size={16} />
            </Button>
          </div>
        )}
      </div>
      <div className="mt-4 min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain pr-1">
        {conversations.length ? (
          conversations.map((conversation) => {
            const selected = selectedConversationIds.includes(conversation._id);
            return (
              <div key={conversation._id} className="flex items-center gap-2">
                {isSelectingConversations ? (
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={() =>
                      toggleConversationSelection(conversation._id)
                    }
                    disabled={isDeletingConversations}
                    aria-label={`Select ${conversation.title}`}
                    className="ml-1 h-4 w-4 shrink-0 accent-cyan-400"
                  />
                ) : null}
                <button
                  type="button"
                  onClick={() =>
                    isSelectingConversations
                      ? toggleConversationSelection(conversation._id)
                      : void openConversation(conversation._id)
                  }
                  className={`min-w-0 flex-1 rounded-2xl px-3 py-3 text-left transition ${
                    conversationId === conversation._id
                      ? "bg-slate-950 text-white dark:bg-primary dark:text-slate-950"
                      : selected
                        ? "bg-primary/15 text-slate-700 dark:text-slate-200"
                        : "bg-slate-50 text-slate-700 hover:bg-slate-100 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/10"
                  }`}
                >
                  <p className="truncate text-sm font-semibold">
                    {conversation.title}
                  </p>
                  <p className="mt-1 truncate text-xs opacity-70">
                    {conversation.preview || "No messages yet"}
                  </p>
                </button>
              </div>
            );
          })
        ) : (
          <p className="px-1 text-sm text-slate-500 dark:text-slate-400">
            Ask Juvo about your journal, risk, or psychology.
          </p>
        )}
      </div>
    </div>
  );

  return (
    <DashboardShell fillViewport>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden xl:grid xl:grid-cols-[280px_minmax(0,1fr)] xl:gap-4">
        <aside className="hidden min-h-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-card xl:flex xl:flex-col">
          {conversationList}
        </aside>

        {threadsOpen ? (
          <div className="fixed inset-0 z-[60] xl:hidden">
            <button
              type="button"
              className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm"
              aria-label="Close conversations"
              onClick={() => setThreadsOpen(false)}
            />
            <div className="juvo-safe-pb absolute inset-x-0 bottom-0 flex max-h-[min(85dvh,720px)] min-w-0 flex-col rounded-t-3xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-white/10 dark:bg-card">
              <div className="mb-3 flex justify-end">
                <button
                  type="button"
                  className="grid h-11 w-11 place-items-center rounded-full border border-slate-200 text-slate-500 dark:border-white/10 dark:text-slate-300"
                  onClick={() => setThreadsOpen(false)}
                  aria-label="Close conversations"
                >
                  <X size={16} />
                </button>
              </div>
              {conversationList}
            </div>
          </div>
        ) : null}

        <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-card">
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 p-3 sm:gap-3 sm:p-4 dark:border-white/10">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-border bg-slate-50 text-slate-600 dark:bg-white/[0.04] dark:text-slate-300">
                <Bot size={20} />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-bold text-slate-950 sm:text-xl dark:text-white">
                  Process coach
                </h1>
                <p className="truncate text-xs text-slate-500 sm:text-sm dark:text-slate-400">
                  {access?.source === "trial" && trialLabel
                    ? `Trial active - ${trialLabel}`
                    : "Juvo reads your journals. It will not give trade signals."}
                </p>
              </div>
            </div>
            <Button
              variant="ghost"
              className="h-11 shrink-0 px-3 xl:hidden"
              onClick={() => setThreadsOpen(true)}
            >
              <MessageSquare size={16} />
              <span className="hidden min-[380px]:inline">Chats</span>
            </Button>
          </div>

          {accessLoading ? (
            <div className="flex min-h-0 flex-1 items-center justify-center p-4 text-sm text-slate-500 dark:text-slate-400">
              Checking JUVO AI access...
            </div>
          ) : !canUseAi ? (
            accessPanel
          ) : (
            <>
              {access?.source === "trial" ? (
                <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-slate-200 px-3 py-2 text-xs font-semibold text-slate-500 sm:px-4 dark:border-white/10 dark:text-slate-400">
                  <Clock3 size={14} className="shrink-0 text-primary" />
                  <span className="min-w-0">
                    3-day trial active{trialLabel ? ` - ${trialLabel}` : ""}
                  </span>
                </div>
              ) : null}

              <div className="relative min-h-0 flex-1 overflow-hidden">
                <div
                  ref={scrollerRef}
                  onScroll={handleScroll}
                  className="absolute inset-0 space-y-4 overflow-x-hidden overflow-y-auto overscroll-contain scroll-smooth p-4"
                >
                  {!messages.length && !isLoading ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {prompts.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => sendMessage(prompt)}
                          className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left text-sm text-slate-600 transition hover:border-primary hover:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/10"
                        >
                          <Sparkles size={16} className="mb-2 text-primary" />
                          {prompt}
                        </button>
                      ))}
                    </div>
                  ) : (
                    messages.map((message, index) => {
                      const fromUser = message.role === "user";
                      const timestamp = message.createdAt
                        ? new Intl.DateTimeFormat(undefined, {
                            hour: "numeric",
                            minute: "2-digit",
                          }).format(new Date(message.createdAt))
                        : null;

                      return (
                        <article
                          key={`${message.role}-${index}`}
                          className={`flex w-full gap-3 ${fromUser ? "flex-row-reverse" : ""}`}
                        >
                          <div
                            className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border ${
                              fromUser
                                ? "border-slate-800 bg-slate-950 text-white dark:border-primary/30 dark:bg-primary dark:text-slate-950"
                                : "border-primary/25 bg-primary/10 text-primary"
                            }`}
                          >
                            {fromUser ? (
                              <UserRound size={15} />
                            ) : (
                              <Bot size={16} />
                            )}
                          </div>
                          <div
                            className={`flex min-w-0 max-w-[min(760px,calc(100%-44px))] flex-col ${fromUser ? "items-end" : "items-start"}`}
                          >
                            <div
                              className={`mb-1 flex items-center gap-2 px-1 text-[11px] font-semibold ${
                                fromUser
                                  ? "justify-end text-slate-500 dark:text-slate-400"
                                  : "text-slate-500 dark:text-slate-400"
                              }`}
                            >
                              <span className={fromUser ? "order-2" : ""}>
                                {fromUser ? "You" : "JUVO"}
                              </span>
                              {timestamp ? (
                                <span className="font-normal">{timestamp}</span>
                              ) : null}
                            </div>
                            <div
                              className={`group relative min-w-0 max-w-full juvo-break-words rounded-xl border px-3 py-2.5 text-sm leading-6 shadow-sm sm:px-4 sm:py-3 ${
                                fromUser
                                  ? "whitespace-pre-wrap border-slate-950 bg-slate-950 text-white dark:border-primary dark:bg-primary dark:text-slate-950"
                                  : "border-slate-200 bg-slate-50 pr-10 text-slate-700 dark:border-white/10 dark:bg-white/[0.035] dark:text-slate-200"
                              }`}
                            >
                              {fromUser ? (
                                message.content
                              ) : (
                                <MarkdownMessage content={message.content} />
                              )}
                              {!fromUser &&
                              Array.isArray(message.planSuggestionDetails) &&
                              message.planSuggestionDetails.length
                                ? message.planSuggestionDetails.map(
                                    (suggestion) => (
                                      <PlanSuggestionCard
                                        key={suggestion._id}
                                        suggestion={suggestion}
                                        onResolved={(next) => {
                                          setMessages((current) =>
                                            current.map((item, itemIndex) => {
                                              if (itemIndex !== index) {
                                                return item;
                                              }
                                              return {
                                                ...item,
                                                planSuggestionDetails: (
                                                  item.planSuggestionDetails ||
                                                  []
                                                ).map((entry) =>
                                                  entry._id === next._id
                                                    ? next
                                                    : entry,
                                                ),
                                              };
                                            }),
                                          );
                                        }}
                                      />
                                    ),
                                  )
                                : null}
                              {!fromUser ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void copyMessage(message.content, index)
                                  }
                                  className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-md text-slate-400 opacity-0 transition hover:bg-slate-200 hover:text-slate-700 focus:opacity-100 group-hover:opacity-100 dark:hover:bg-white/10 dark:hover:text-white"
                                  aria-label="Copy JUVO response"
                                  title="Copy response"
                                >
                                  {copiedMessage === index ? (
                                    <Check
                                      size={14}
                                      className="text-emerald-500"
                                    />
                                  ) : (
                                    <Copy size={14} />
                                  )}
                                </button>
                              ) : null}
                            </div>
                          </div>
                        </article>
                      );
                    })
                  )}
                  {isLoading ? (
                    <div className="flex items-start gap-3">
                      <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
                        <Bot size={16} />
                      </div>
                      <div>
                        <p className="mb-1 px-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          JUVO
                        </p>
                        <div className="flex w-fit items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-white/10 dark:bg-white/[0.035]">
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.2s]" />
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.1s]" />
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary" />
                        </div>
                      </div>
                    </div>
                  ) : null}
                  {error ? (
                    <div className="rounded-2xl bg-rose-500/10 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
                      {error}
                    </div>
                  ) : null}
                </div>

                {showJump ? (
                  <button
                    type="button"
                    onClick={() => scrollToLatest(true)}
                    className="absolute bottom-4 left-1/2 z-10 grid h-11 w-11 -translate-x-1/2 place-items-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-lg shadow-slate-950/10 transition hover:bg-slate-50 dark:border-white/10 dark:bg-card dark:text-white dark:hover:bg-white/10"
                    aria-label="Jump to latest message"
                  >
                    <ChevronDown size={20} />
                  </button>
                ) : null}
              </div>

              <form
                className="juvo-safe-pb shrink-0 border-t border-slate-200 p-2.5 dark:border-white/10 sm:p-4"
                onSubmit={handleSubmit}
              >
                {canAskJournal && attachedJournalIds.length ? (
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-1 text-xs font-semibold text-primary">
                      <BookOpenText size={12} />
                      {attachedJournalIds.length} journal
                      {attachedJournalIds.length === 1 ? "" : "s"} attached
                    </span>
                    <button
                      type="button"
                      className="min-h-9 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white"
                      onClick={() => setAttachedJournalIds([])}
                    >
                      Clear
                    </button>
                  </div>
                ) : null}
                <div className="flex min-w-0 items-end gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1.5 shadow-sm transition focus-within:border-primary/60 focus-within:bg-white focus-within:ring-2 focus-within:ring-primary/10 dark:border-white/10 dark:bg-white/[0.035] dark:focus-within:bg-white/[0.06] sm:gap-2 sm:p-2">
                  {canAskJournal ? (
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-11 w-11 shrink-0 rounded-lg px-0 sm:h-14 sm:w-14"
                      aria-label="Attach journals"
                      title="Press \\ to attach journals"
                      onClick={() => setJournalPickerOpen(true)}
                    >
                      <BookOpenText size={16} />
                    </Button>
                  ) : null}
                  <textarea
                    className={`${controlClassName} min-h-11 max-h-32 min-w-0 flex-1 resize-none border-0 bg-transparent py-2.5 shadow-none focus:border-transparent focus:ring-0 dark:bg-transparent sm:min-h-[48px] sm:py-3`}
                    rows={2}
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    onKeyDown={handleComposerKeyDown}
                    placeholder={
                      canAskJournal
                        ? "Ask about your process - \\ attaches journals"
                        : "Ask about your process, not the next setup"
                    }
                  />
                  <Button
                    type="submit"
                    disabled={isLoading || !input.trim()}
                    className="h-11 w-11 shrink-0 rounded-lg px-0 py-0 sm:h-14 sm:w-14"
                    aria-label="Send message"
                    title="Send message"
                  >
                    <Send size={16} />
                  </Button>
                </div>
              </form>
              <JournalAttachPicker
                open={journalPickerOpen}
                selectedIds={attachedJournalIds}
                onClose={() => setJournalPickerOpen(false)}
                onConfirm={(ids) => {
                  setAttachedJournalIds(ids);
                  setJournalPickerOpen(false);
                }}
              />
            </>
          )}
        </section>
      </div>
    </DashboardShell>
  );
}
