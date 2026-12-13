"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  EyeOff,
  Inbox,
  Mail,
  MessageSquare,
  Phone,
  RefreshCw,
  Send,
  UserCheck,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";

import { CopyButton } from "@/components/shared/copy-button";
import { TableEmptyState, TableErrorState } from "@/components/shared/data-state";
import { SearchInput } from "@/components/shared/search-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { formatDateTime } from "@/features/orders/order-badges";
import { ApiClientError } from "@/lib/api-client";
import {
  fetchSupportConversation,
  fetchSupportInbox,
  replySupportConversation,
  setAdminSupportReadState,
  updateSupportConversationStatus,
} from "@/services/support-chat.service";
import type { SupportConversationStatus } from "@/types/api";

const STATUS_BADGE: Record<
  SupportConversationStatus,
  { label: string; variant: "warning" | "default" | "success" }
> = {
  OPEN: { label: "Open", variant: "warning" },
  PENDING: { label: "Replied", variant: "default" },
  RESOLVED: { label: "Resolved", variant: "success" },
};

export function SupportChatManager() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const idFromUrl = searchParams.get("id");

  const [statusFilter, setStatusFilter] = useState<
    "" | SupportConversationStatus
  >("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [clearedSelection, setClearedSelection] = useState(false);
  const [replyBody, setReplyBody] = useState("");
  const [sending, setSending] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const inboxQuery = useQuery({
    queryKey: ["admin-support-inbox", { status: statusFilter, search }],
    queryFn: () =>
      fetchSupportInbox({
        limit: 40,
        status: statusFilter || undefined,
        search: search || undefined,
      }),
    refetchInterval: 15_000,
  });

  const items = useMemo(
    () => inboxQuery.data?.items ?? [],
    [inboxQuery.data],
  );
  const summary = inboxQuery.data?.summary;
  const activeConversationId = clearedSelection
    ? null
    : (selectedId ?? idFromUrl ?? items[0]?.id ?? null);

  const threadQuery = useQuery({
    queryKey: ["admin-support-thread", activeConversationId],
    queryFn: () => fetchSupportConversation(activeConversationId!),
    enabled: Boolean(activeConversationId),
    refetchInterval: 8_000,
  });

  const activeThread = threadQuery.data;

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConversationId || !replyBody.trim()) return;
    setSending(true);
    setFeedback(null);
    try {
      await replySupportConversation(activeConversationId, replyBody.trim());
      setReplyBody("");
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["admin-support-thread", activeConversationId],
        }),
        queryClient.invalidateQueries({ queryKey: ["admin-support-inbox"] }),
      ]);
    } catch (err) {
      setFeedback(
        err instanceof ApiClientError ? err.message : "Failed to send reply.",
      );
    } finally {
      setSending(false);
    }
  };

  const handleStatusUpdate = async (
    payload: { status?: SupportConversationStatus; assignToMe?: boolean },
  ) => {
    if (!activeConversationId) return;
    setUpdatingStatus(true);
    setFeedback(null);
    try {
      await updateSupportConversationStatus(activeConversationId, payload);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["admin-support-thread", activeConversationId],
        }),
        queryClient.invalidateQueries({ queryKey: ["admin-support-inbox"] }),
      ]);
    } catch (err) {
      setFeedback(
        err instanceof ApiClientError
          ? err.message
          : "Unable to update ticket status.",
      );
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleMarkUnseen = async () => {
    if (!activeConversationId) return;
    setUpdatingStatus(true);
    setFeedback(null);
    try {
      await setAdminSupportReadState(activeConversationId, false);
      setSelectedId(null);
      setClearedSelection(true);
      await queryClient.invalidateQueries({ queryKey: ["admin-support-inbox"] });
    } catch (err) {
      setFeedback(
        err instanceof ApiClientError
          ? err.message
          : "Unable to mark conversation as unseen.",
      );
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Live Customer Support Inbox
          </h1>
          <p className="text-sm text-muted-foreground">
            Respond to live storefront customer chats, assign tickets, and resolve order inquiries in real time.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            void inboxQuery.refetch();
            if (activeConversationId) void threadQuery.refetch();
          }}
          loading={inboxQuery.isFetching && !inboxQuery.isLoading}
        >
          <RefreshCw className="h-4 w-4" />
          <span>Sync Inbox</span>
        </Button>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-4">
        <Card className="bg-carbon text-white">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span>Unread Messages</span>
              <MessageSquare className="h-4 w-4 text-brand" />
            </div>
            <p className="mt-1.5 font-mono text-2xl font-bold">
              {summary?.totalUnread ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Open Queue</span>
              <Inbox className="h-4 w-4 text-amber-600" />
            </div>
            <p className="mt-1.5 font-mono text-2xl font-bold text-foreground">
              {summary?.openCount ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Awaiting Customer</span>
              <Clock className="h-4 w-4 text-sky-600" />
            </div>
            <p className="mt-1.5 font-mono text-2xl font-bold text-foreground">
              {summary?.pendingCount ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Resolved Tickets</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-1.5 font-mono text-2xl font-bold text-emerald-700">
              {summary?.resolvedCount ?? 0}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 2-Pane Live Chat Workspace */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left Conversation List */}
        <Card className="flex flex-col overflow-hidden lg:col-span-5 lg:sticky lg:top-[76px] lg:self-start lg:max-h-[calc(100vh-6rem)]">
          <CardHeader className="space-y-3 border-b border-border/70 pb-3.5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSearch(searchInput.trim());
              }}
              className="flex gap-2"
            >
              <SearchInput
                value={searchInput}
                onChange={setSearchInput}
                onClear={() => setSearch("")}
                placeholder="Search customer, email, subject..."
                containerClassName="flex-1"
              />
              <Button type="submit" size="sm" variant="outline">
                Search
              </Button>
            </form>

            <div className="flex flex-wrap gap-1.5">
              {[
                { key: "", label: "All" },
                { key: "OPEN", label: "Open" },
                { key: "PENDING", label: "Replied" },
                { key: "RESOLVED", label: "Resolved" },
              ].map((tab) => (
                <button
                  key={tab.key || "all"}
                  type="button"
                  onClick={() =>
                    setStatusFilter(tab.key as "" | SupportConversationStatus)
                  }
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                    statusFilter === tab.key
                      ? "bg-carbon text-white"
                      : "bg-surface-muted text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </CardHeader>

          <CardContent className="max-h-[540px] flex-1 divide-y divide-border/70 overflow-y-auto p-0">
            {inboxQuery.isLoading ? (
              <div className="space-y-3 p-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full rounded-xl" />
                ))}
              </div>
            ) : inboxQuery.isError ? (
              <div className="p-8">
                <TableErrorState
                  message={
                    inboxQuery.error instanceof ApiClientError
                      ? inboxQuery.error.message
                      : "Failed to load support inbox."
                  }
                  onRetry={() => void inboxQuery.refetch()}
                />
              </div>
            ) : items.length === 0 ? (
              <div className="p-8">
                <TableEmptyState
                  title="No support conversations"
                  description="Customer live chat inquiries will stream here automatically."
                />
              </div>
            ) : (
              items.map((conv) => {
                const cfg = STATUS_BADGE[conv.status];
                const isSelected = activeConversationId === conv.id;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => {
                      setClearedSelection(false);
                      setSelectedId(conv.id);
                    }}
                    className={`flex w-full items-start justify-between gap-3 p-4 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-brand-soft/45 border-l-2 border-l-brand"
                        : conv.unreadForAdmin > 0
                          ? "bg-amber-50/40 hover:bg-surface-subtle"
                          : "hover:bg-surface-subtle"
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-foreground">
                          {conv.customerName}
                        </span>
                        <Badge variant={cfg.variant}>{cfg.label}</Badge>
                      </div>
                      <p className="truncate text-xs font-medium text-foreground">
                        {conv.subject}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {conv.lastMessagePreview ?? "No messages yet"}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {formatDateTime(conv.lastMessageAt)}
                      </span>
                      {conv.unreadForAdmin > 0 ? (
                        <span className="flex h-5 items-center justify-center rounded-full bg-brand px-2 font-mono text-[10px] font-bold text-white">
                          Unseen ({conv.unreadForAdmin})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-emerald-600">
                          <CheckCheck className="h-3 w-3" />
                          Seen
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Right Live Thread */}
        <Card className="flex min-h-[540px] flex-col lg:col-span-7 lg:sticky lg:top-[76px] lg:self-start lg:max-h-[calc(100vh-6rem)]">
          {!activeConversationId ? (
            <CardContent className="flex flex-1 flex-col items-center justify-center p-10 text-center">
              <MessageSquare className="mb-3 h-9 w-9 text-slate-300" />
              <CardTitle className="text-base">Select a conversation</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                Pick any ticket from the left inbox to view history and reply live.
              </p>
            </CardContent>
          ) : threadQuery.isLoading ? (
            <CardContent className="flex-1 space-y-4 p-6">
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-24 w-3/4 rounded-xl" />
              <Skeleton className="ml-auto h-20 w-2/3 rounded-xl" />
              <Skeleton className="h-24 w-3/4 rounded-xl" />
            </CardContent>
          ) : threadQuery.isError || !activeThread ? (
            <CardContent className="flex flex-1 items-center justify-center p-8">
              <TableErrorState
                message={
                  threadQuery.error instanceof ApiClientError
                    ? threadQuery.error.message
                    : "Unable to load this conversation thread."
                }
                onRetry={() => void threadQuery.refetch()}
              />
            </CardContent>
          ) : (
            <>
              {/* Thread Header */}
              <CardHeader className="flex flex-col gap-3 border-b border-border/70 bg-surface-subtle/60 pb-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-base">
                      {activeThread.subject}
                    </CardTitle>
                    <Badge variant={STATUS_BADGE[activeThread.status].variant}>
                      {STATUS_BADGE[activeThread.status].label}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">
                      {activeThread.customerName}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Mail className="h-3 w-3" />
                      {activeThread.customerEmail}
                      <CopyButton
                        value={activeThread.customerEmail}
                        label="Copy email"
                      />
                    </span>
                    {activeThread.customerPhone && (
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Phone className="h-3 w-3" />
                        {activeThread.customerPhone}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(activeThread.messages ?? []).some(
                    (m) => m.senderRole === "CUSTOMER",
                  ) && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={updatingStatus}
                      onClick={() => void handleMarkUnseen()}
                    >
                      <EyeOff className="h-3.5 w-3.5" />
                      <span>Mark Unseen</span>
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={updatingStatus}
                    onClick={() => void handleStatusUpdate({ assignToMe: true })}
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    <span>
                      {activeThread.assignedTo
                        ? activeThread.assignedTo.name
                        : "Assign to Me"}
                    </span>
                  </Button>
                  {activeThread.status !== "RESOLVED" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      loading={updatingStatus}
                      onClick={() =>
                        void handleStatusUpdate({ status: "RESOLVED" })
                      }
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Resolve</span>
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      loading={updatingStatus}
                      onClick={() =>
                        void handleStatusUpdate({ status: "OPEN" })
                      }
                    >
                      <span>Reopen</span>
                    </Button>
                  )}
                </div>
              </CardHeader>

              {/* Messages Stream */}
              <CardContent className="flex-1 space-y-3 overflow-y-auto p-5 max-h-[380px]">
                {(activeThread.messages ?? []).map((msg) => {
                  const isStaff = msg.senderRole === "STAFF";
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${
                        isStaff ? "items-end" : "items-start"
                      }`}
                    >
                      <div
                        className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm shadow-xs ${
                          isStaff
                            ? "bg-carbon text-white rounded-br-sm"
                            : "border border-border bg-surface-muted/60 text-foreground rounded-bl-sm"
                        }`}
                      >
                        <p className="whitespace-pre-wrap leading-relaxed">
                          {msg.body}
                        </p>
                      </div>
                      <span className="mt-1 inline-flex items-center gap-1.5 px-1 text-[10px] text-muted-foreground">
                        <span>
                          {msg.senderName} · {formatDateTime(msg.createdAt)}
                        </span>
                        {isStaff &&
                          (msg.seenAt ? (
                            <span
                              className="inline-flex items-center gap-0.5 font-semibold text-emerald-600"
                              title={`Customer seen at ${formatDateTime(msg.seenAt)}`}
                            >
                              <CheckCheck className="h-3 w-3" />
                              Seen
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 text-slate-400">
                              <Check className="h-3 w-3" />
                              Unseen
                            </span>
                          ))}
                      </span>
                    </div>
                  );
                })}
              </CardContent>

              {/* Reply Composer */}
              <form
                onSubmit={handleSendReply}
                className="border-t border-border/70 bg-surface-subtle/50 p-4 space-y-2.5"
              >
                {feedback && (
                  <p className="text-xs font-medium text-red-600">{feedback}</p>
                )}
                <RichTextEditor
                  compact
                  outputFormat="text"
                  value={replyBody}
                  onChange={setReplyBody}
                  placeholder="Write a helpful reply to the customer..."
                />
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    size="sm"
                    loading={sending}
                    loadingText="Sending..."
                    disabled={!replyBody.trim()}
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Send Reply</span>
                  </Button>
                </div>
              </form>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
