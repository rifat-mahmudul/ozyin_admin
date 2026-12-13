"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Bell,
  Briefcase,
  CheckCheck,
  CreditCard,
  MessageSquare,
  Package,
  Radio,
  ShieldAlert,
  ShoppingBag,
  Star,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import { API_BASE_URL, refreshAuthSession } from "@/lib/api-client";
import {
  clearAllNotifications,
  deleteNotification,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  triggerTestNotification,
} from "@/services/notifications.service";
import type {
  NotificationFeedResponse,
  RealtimeNotificationRecord,
  RealtimeNotificationType,
} from "@/types/api";

function safeAdminHref(href: string): string {
  if (!href || href.startsWith("//") || href.startsWith("/\\")) {
    return "/admin";
  }
  return href === "/admin" ||
    href.startsWith("/admin/") ||
    href.startsWith("/admin?")
    ? href
    : "/admin";
}

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 45) return "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function getNotificationIcon(type: RealtimeNotificationType) {
  switch (type) {
    case "NEW_ORDER":
      return { Icon: ShoppingBag, bg: "bg-brand-soft text-brand" };
    case "ORDER_STATUS":
      return { Icon: Package, bg: "bg-sky-50 text-sky-600" };
    case "PAYMENT_VERIFIED":
      return { Icon: CreditCard, bg: "bg-emerald-50 text-emerald-600" };
    case "NEW_REVIEW":
      return { Icon: Star, bg: "bg-amber-50 text-amber-600" };
    case "LOW_STOCK":
      return { Icon: AlertTriangle, bg: "bg-rose-50 text-rose-600" };
    case "RISK_ALERT":
      return { Icon: ShieldAlert, bg: "bg-red-50 text-red-600" };
    case "SUPPORT_CHAT":
      return { Icon: MessageSquare, bg: "bg-indigo-50 text-indigo-600" };
    case "CAREER_APPLICATION":
      return { Icon: Briefcase, bg: "bg-teal-50 text-teal-600" };
  }
}

function playNotificationChime() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1174.66, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.24);
  } catch {
    // Browser autoplay policy may block sound before user gesture
  }
}

export function RealtimeNotifications() {
  const queryClient = useQueryClient();
  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const isMounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<"ALL" | "UNREAD">("ALL");
  const [streamConnected, setStreamConnected] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [sendingTest, setSendingTest] = useState(false);
  const [toasts, setToasts] = useState<RealtimeNotificationRecord[]>([]);

  const soundRef = useRef(soundEnabled);
  const toastTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const refreshingSseRef = useRef(false);
  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);

  const notificationsQuery = useQuery({
    queryKey: ["admin-notifications"],
    queryFn: fetchNotifications,
    staleTime: 30_000,
  });

  // Close popover on outside click or Escape
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        open &&
        !containerRef.current?.contains(target) &&
        !popoverRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (open && e.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  // Live Server-Sent Events (SSE) subscription
  useEffect(() => {
    if (typeof EventSource === "undefined") return;

    const es = new EventSource(`${API_BASE_URL}/notifications/stream`, {
      withCredentials: true,
    });

    const handleConnected = () => {
      setStreamConnected(true);
    };

    const handleNotification = (event: MessageEvent<string>) => {
      try {
        const incoming = JSON.parse(event.data) as RealtimeNotificationRecord;
        const normalized: RealtimeNotificationRecord = {
          ...incoming,
          isRead: false,
        };

        queryClient.setQueryData<NotificationFeedResponse>(
          ["admin-notifications"],
          (prev) => {
            const currentItems = prev?.items ?? [];
            const filtered = currentItems.filter((x) => x.id !== normalized.id);
            const nextItems = [normalized, ...filtered].slice(0, 30);
            const unreadCount = nextItems.reduce(
              (acc, item) => (item.isRead ? acc : acc + 1),
              0,
            );
            return { items: nextItems, unreadCount };
          },
        );

        // Auto-refresh related views in background
        void queryClient.invalidateQueries({ queryKey: ["analytics-overview"] });
        void queryClient.invalidateQueries({ queryKey: ["analytics-financial"] });
        void queryClient.invalidateQueries({ queryKey: ["analytics-growth"] });
        void queryClient.invalidateQueries({ queryKey: ["admin", "overview"] });
        if (incoming.type === "NEW_ORDER" || incoming.type === "ORDER_STATUS") {
          void queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
          void queryClient.invalidateQueries({ queryKey: ["admin-order"] });
        } else if (incoming.type === "PAYMENT_VERIFIED") {
          void queryClient.invalidateQueries({ queryKey: ["admin-payments"] });
          void queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
          void queryClient.invalidateQueries({ queryKey: ["admin-order"] });
        } else if (incoming.type === "NEW_REVIEW") {
          void queryClient.invalidateQueries({ queryKey: ["admin-reviews"] });
        } else if (incoming.type === "SUPPORT_CHAT") {
          void queryClient.invalidateQueries({
            queryKey: ["admin-support-inbox"],
          });
          void queryClient.invalidateQueries({
            queryKey: ["admin-support-thread"],
          });
        } else if (incoming.type === "CAREER_APPLICATION") {
          void queryClient.invalidateQueries({
            queryKey: ["admin-careers-applications"],
          });
          void queryClient.invalidateQueries({
            queryKey: ["admin-careers-jobs"],
          });
        }

        if (soundRef.current) {
          playNotificationChime();
        }

        setToasts((prev) => [normalized, ...prev].slice(0, 3));
        const timer = setTimeout(() => {
          toastTimersRef.current.delete(timer);
          setToasts((prev) => prev.filter((t) => t.id !== normalized.id));
        }, 6000);
        toastTimersRef.current.add(timer);
      } catch {
        // Ignore malformed SSE payload
      }
    };

    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    es.addEventListener("connected", handleConnected);
    es.addEventListener("notification", handleNotification as EventListener);
    es.onerror = () => {
      setStreamConnected(false);
      if (!refreshingSseRef.current) {
        refreshingSseRef.current = true;
        void refreshAuthSession()
          .then((ok) => {
            if (!ok) {
              es.close();
              void queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
            }
          })
          .finally(() => {
            retryTimer = setTimeout(() => {
              refreshingSseRef.current = false;
            }, 10_000);
          });
      }
    };

    const timers = toastTimersRef.current;
    return () => {
      es.removeEventListener("connected", handleConnected);
      es.removeEventListener(
        "notification",
        handleNotification as EventListener,
      );
      es.close();
      setStreamConnected(false);
      if (retryTimer) {
        clearTimeout(retryTimer);
      }
      for (const timer of timers) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, [queryClient]);

  const items = notificationsQuery.data?.items ?? [];
  const unreadCount = notificationsQuery.data?.unreadCount ?? 0;
  const visibleItems =
    filter === "UNREAD" ? items.filter((item) => !item.isRead) : items;

  const handleMarkRead = async (id: string) => {
    queryClient.setQueryData<NotificationFeedResponse>(
      ["admin-notifications"],
      (prev) => {
        if (!prev) return prev;
        const nextItems = prev.items.map((item) =>
          item.id === id ? { ...item, isRead: true } : item,
        );
        return {
          items: nextItems,
          unreadCount: nextItems.reduce((a, x) => (x.isRead ? a : a + 1), 0),
        };
      },
    );
    await markNotificationRead(id).catch(() => undefined);
  };

  const handleMarkAllRead = async () => {
    queryClient.setQueryData<NotificationFeedResponse>(
      ["admin-notifications"],
      (prev) => {
        if (!prev) return prev;
        return {
          items: prev.items.map((item) => ({ ...item, isRead: true })),
          unreadCount: 0,
        };
      },
    );
    await markAllNotificationsRead().catch(() => undefined);
  };

  const handleDeleteNotification = async (
    e: React.MouseEvent,
    id: string,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    queryClient.setQueryData<NotificationFeedResponse>(
      ["admin-notifications"],
      (prev) => {
        if (!prev) return prev;
        const nextItems = prev.items.filter((item) => item.id !== id);
        return {
          items: nextItems,
          unreadCount: nextItems.reduce((a, x) => (x.isRead ? a : a + 1), 0),
        };
      },
    );
    await deleteNotification(id).catch(() => undefined);
  };

  const handleClearAll = async () => {
    queryClient.setQueryData<NotificationFeedResponse>(
      ["admin-notifications"],
      () => ({ items: [], unreadCount: 0 }),
    );
    await clearAllNotifications().catch(() => undefined);
  };

  const handleSendTest = async () => {
    setSendingTest(true);
    try {
      await triggerTestNotification();
    } finally {
      setSendingTest(false);
    }
  };

  return (
    <>
      <div ref={containerRef} className="relative mx-0.5">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label="Open notifications"
          className={`relative flex h-9 w-9 items-center justify-center rounded-xl border transition-all cursor-pointer ${
            open
              ? "border-brand/50 bg-brand-soft/60 text-brand shadow-xs"
              : "border-border/80 bg-surface-subtle/80 text-foreground hover:border-brand/40 hover:bg-surface shadow-xs"
          }`}
        >
          <Bell className="h-[17px] w-[17px]" />
          <span
            title={streamConnected ? "Live SSE Connected" : "Reconnecting..."}
            className={`absolute -bottom-0.5 -left-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-surface ${
              streamConnected ? "bg-emerald-500" : "bg-amber-400"
            }`}
          />
          {unreadCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand px-1 font-mono text-[10px] font-bold leading-none tabular-nums text-white ring-2 ring-surface shadow-xs">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </button>

        {open &&
          isMounted &&
          createPortal(
            <div
              ref={popoverRef}
              className="animate-modal-pop fixed right-4 top-[72px] z-[60] w-[calc(100vw-2rem)] max-w-[400px] overflow-hidden rounded-2xl border border-border border-t-2 border-t-brand bg-surface shadow-[0_24px_64px_-16px_rgba(12,14,20,0.28)] sm:right-6"
            >
            {/* Popover Header */}
            <div className="flex items-center justify-between border-b border-border/80 bg-surface-subtle/60 px-4 py-3">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-foreground">
                  Live Notifications
                </h3>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                    streamConnected
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-700"
                  }`}
                >
                  <Radio className="h-2.5 w-2.5" />
                  {streamConnected ? "LIVE" : "SYNC"}
                </span>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSoundEnabled((s) => !s)}
                  title={soundEnabled ? "Mute alert chime" : "Enable alert chime"}
                  className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground cursor-pointer"
                >
                  {soundEnabled ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void handleSendTest()}
                  disabled={sendingTest}
                  className="rounded-lg border border-border bg-surface px-2 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-brand hover:text-brand disabled:opacity-50 cursor-pointer"
                >
                  {sendingTest ? "Sending..." : "Test Alert"}
                </button>
              </div>
            </div>

            {/* Filter & Mark All Bar */}
            <div className="flex items-center justify-between border-b border-border/60 px-4 py-2 text-xs">
              <div className="flex items-center gap-1.5">
                {(["ALL", "UNREAD"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilter(tab)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      filter === tab
                        ? "bg-carbon text-white"
                        : "text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                    }`}
                  >
                    {tab === "ALL"
                      ? `All (${items.length})`
                      : `Unread (${unreadCount})`}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2.5">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleMarkAllRead()}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand hover:underline cursor-pointer"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Read all
                  </button>
                )}
                {items.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleClearAll()}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    Clear all
                  </button>
                )}
              </div>
            </div>

            {/* Scrollable Feed */}
            <div className="max-h-[380px] overflow-y-auto divide-y divide-border/60">
              {visibleItems.length === 0 ? (
                <div className="px-6 py-12 text-center">
                  <Bell className="mx-auto mb-2 h-7 w-7 text-slate-300" />
                  <p className="text-xs font-semibold text-foreground">
                    {filter === "UNREAD"
                      ? "You're all caught up!"
                      : "No notifications yet"}
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    New orders, payments, reviews, and low-stock alerts appear here instantly.
                  </p>
                </div>
              ) : (
                visibleItems.map((item) => {
                  const { Icon, bg } = getNotificationIcon(item.type);
                  return (
                    <div
                      key={item.id}
                      className={`group relative flex items-start gap-3 px-4 py-3 transition-colors hover:bg-surface-subtle ${
                        !item.isRead ? "bg-brand-soft/20" : ""
                      }`}
                    >
                      <Link
                        href={safeAdminHref(item.href)}
                        onClick={() => {
                          if (!item.isRead) {
                            void handleMarkRead(item.id);
                          }
                          setOpen(false);
                        }}
                        className="flex min-w-0 flex-1 items-start gap-3"
                      >
                        <div
                          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${bg}`}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-xs font-semibold text-foreground">
                              {item.title}
                            </p>
                            <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                              {formatRelativeTime(item.createdAt)}
                            </span>
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                            {item.message}
                          </p>
                        </div>
                      </Link>
                      <div className="flex shrink-0 items-center gap-1.5 pt-1">
                        {!item.isRead && (
                          <span className="h-2 w-2 rounded-full bg-brand" />
                        )}
                        <button
                          type="button"
                          onClick={(e) => void handleDeleteNotification(e, item.id)}
                          aria-label="Delete notification"
                          title="Delete notification"
                          className="rounded-md p-1 text-slate-400 opacity-70 transition-all hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>,
            document.body,
          )}
      </div>

      {/* Live Floating Toast Stack (Top-Right below sticky topbar, never overlaps bottom Save/Bulk bars) */}
      {!open &&
        isMounted &&
        toasts.length > 0 &&
        createPortal(
          <div
            aria-live="polite"
            className="pointer-events-none fixed left-4 right-4 top-[74px] z-[70] flex flex-col gap-2.5 sm:left-auto sm:right-6 sm:w-[376px] print:hidden"
          >
          {toasts.map((toast) => {
            const { Icon, bg } = getNotificationIcon(toast.type);
            return (
              <div
                key={toast.id}
                className="animate-modal-pop pointer-events-auto flex items-start gap-3 rounded-2xl border border-white/10 bg-carbon/95 p-3.5 text-white shadow-2xl backdrop-blur-md"
              >
                <div
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${bg}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-bold text-white">
                      {toast.title}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setToasts((prev) =>
                          prev.filter((t) => t.id !== toast.id),
                        )
                      }
                      aria-label="Dismiss notification"
                      className="rounded p-0.5 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-[11px] text-zinc-300">
                    {toast.message}
                  </p>
                  <Link
                    href={safeAdminHref(toast.href)}
                    onClick={() => {
                      void handleMarkRead(toast.id);
                      setToasts((prev) =>
                        prev.filter((t) => t.id !== toast.id),
                      );
                    }}
                    className="mt-1.5 inline-block text-[11px] font-semibold text-brand hover:underline"
                  >
                    View details →
                  </Link>
                </div>
              </div>
            );
          })}
        </div>,
          document.body,
        )}
    </>
  );
}
