"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Clock,
  EyeOff,
  MessageSquare,
  Package,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { CopyButton } from "@/components/shared/copy-button";
import { TableEmptyState, TableErrorState } from "@/components/shared/data-state";
import { SearchInput } from "@/components/shared/search-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  LeadCardListSkeleton,
  Skeleton,
  SkeletonDark,
} from "@/components/ui/skeleton";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { formatDateTime } from "@/features/orders/order-badges";
import { ApiClientError } from "@/lib/api-client";
import {
  deleteAdminReview,
  fetchAdminReviews,
  moderateAdminReview,
} from "@/services/reviews.service";
import type { ProductReviewRecord, ReviewStatus } from "@/types/api";

const STATUS_BADGE: Record<
  ReviewStatus,
  { label: string; variant: "success" | "warning" | "danger" }
> = {
  APPROVED: { label: "Published", variant: "success" },
  PENDING: { label: "Pending Review", variant: "warning" },
  REJECTED: { label: "Hidden", variant: "danger" },
};

const QUICK_REPLIES: Array<{ label: string; text: string }> = [
  {
    label: "5-Star Thank You",
    text: "Thank you for shopping with OZYIN! We are thrilled to know you loved the quality and fit. See you again soon.",
  },
  {
    label: "Support Follow-up",
    text: "Thank you for sharing your honest feedback. Our Care Team would love to make this right—please reply to our SMS or inbox us with your order number.",
  },
  {
    label: "Care Tip",
    text: "Appreciate your verified review! For longest fabric life, we recommend cold gentle wash inside-out and shade drying.",
  },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function renderStars(rating: number, size: "sm" | "md" = "sm") {
  const dim = size === "md" ? "h-4 w-4" : "h-3.5 w-3.5";
  return (
    <div
      className="flex items-center gap-0.5"
      aria-label={`${rating} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`${dim} ${
            n <= rating
              ? "fill-amber-400 text-amber-400"
              : "fill-surface-muted text-slate-300"
          }`}
        />
      ))}
    </div>
  );
}

export function ReviewsManager() {
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<"" | ReviewStatus>("");
  const [ratingFilter, setRatingFilter] = useState<"" | string>("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const [replyingTo, setReplyingTo] = useState<ProductReviewRecord | null>(null);
  const [replyText, setReplyText] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteReviewId, setConfirmDeleteReviewId] = useState<
    string | null
  >(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const reviewsQuery = useQuery({
    queryKey: [
      "admin-reviews",
      { page, status: statusFilter, rating: ratingFilter, search },
    ],
    queryFn: () =>
      fetchAdminReviews({
        page,
        limit: 20,
        status: statusFilter || undefined,
        rating: ratingFilter ? Number(ratingFilter) : undefined,
        search: search || undefined,
      }),
  });

  const handleStatusChange = async (id: string, status: ReviewStatus) => {
    setBusyId(id);
    setFeedback(null);
    try {
      await moderateAdminReview(id, { status });
      await queryClient.invalidateQueries({ queryKey: ["admin-reviews"] });
      setFeedback({
        type: "success",
        text: `Review marked as ${STATUS_BADGE[status].label.toLowerCase()}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof ApiClientError
            ? err.message
            : "Unable to update review.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyingTo) return;
    setBusyId(replyingTo.id);
    setFeedback(null);
    try {
      await moderateAdminReview(replyingTo.id, {
        adminReply: replyText.trim() || null,
      });
      await queryClient.invalidateQueries({ queryKey: ["admin-reviews"] });
      setReplyingTo(null);
      setReplyText("");
      setFeedback({
        type: "success",
        text: "Official store reply saved.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof ApiClientError
            ? err.message
            : "Unable to save reply.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setFeedback(null);
    try {
      await deleteAdminReview(id);
      await queryClient.invalidateQueries({ queryKey: ["admin-reviews"] });
      setConfirmDeleteReviewId(null);
      setFeedback({ type: "success", text: "Review deleted permanently." });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof ApiClientError
            ? err.message
            : "Unable to delete review.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const reviews = useMemo(
    () => reviewsQuery.data?.items ?? [],
    [reviewsQuery.data],
  );
  const meta = reviewsQuery.data?.meta;

  const stats = useMemo(() => {
    const totalShown = reviews.length;
    const avg =
      totalShown > 0
        ? reviews.reduce((sum, r) => sum + r.rating, 0) / totalShown
        : 0;
    const pending = reviews.filter((r) => r.status === "PENDING").length;
    const verified = reviews.filter((r) => r.isVerifiedPurchase).length;
    const unreplied = reviews.filter((r) => !r.adminReply).length;
    const distribution = [5, 4, 3, 2, 1].map((star) => {
      const count = reviews.filter((r) => r.rating === star).length;
      const pct = totalShown > 0 ? Math.round((count / totalShown) * 100) : 0;
      return { star, count, pct };
    });

    return { totalShown, avg, pending, verified, unreplied, distribution };
  }, [reviews]);

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Verified Customer Reviews
          </h1>
          <p className="text-sm text-muted-foreground">
            Moderate ratings from verified buyers, publish official OZYIN responses, and safeguard brand trust.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => reviewsQuery.refetch()}
          loading={reviewsQuery.isFetching && !reviewsQuery.isLoading}
        >
          <RefreshCw className="h-4 w-4" />
          <span>Refresh</span>
        </Button>
      </div>

      {/* Reputation Overview + Rating Breakdown */}
      {reviewsQuery.isLoading ? (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
            <SkeletonDark className="h-32 w-full rounded-2xl bg-carbon" />
            <Skeleton className="h-32 w-full rounded-2xl" />
            <Skeleton className="h-32 w-full rounded-2xl" />
            <Skeleton className="h-32 w-full rounded-2xl" />
          </div>
          <div className="rounded-2xl border border-border/90 bg-surface p-5 lg:col-span-5 space-y-3">
            <Skeleton className="h-4 w-36" />
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-5 w-full rounded-full" />
            ))}
          </div>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
            <Card className="bg-carbon text-white shadow-sm">
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span>Average Rating</span>
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <p className="font-mono text-3xl font-bold tabular-nums">
                    {stats.avg > 0 ? stats.avg.toFixed(1) : "0.0"}
                  </p>
                  <span className="text-xs text-slate-400">/ 5.0</span>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  {renderStars(Math.round(stats.avg), "sm")}
                  <span className="text-[11px] text-slate-400">
                    ({meta?.total ?? stats.totalShown} total)
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Pending Queue</span>
                  <Clock className="h-4 w-4 text-amber-600" />
                </div>
                <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-foreground">
                  {stats.pending}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Awaiting moderation on current view
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Verified Buyers</span>
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                </div>
                <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-emerald-700">
                  {stats.verified}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Linked to fulfilled customer orders
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Needs Reply</span>
                  <MessageSquare className="h-4 w-4 text-brand" />
                </div>
                <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-foreground">
                  {stats.unreplied}
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Reviews without an official response
                </p>
              </CardContent>
            </Card>
          </div>

          {/* 5-star to 1-star distribution */}
          <Card className="lg:col-span-5">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Rating Distribution</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {stats.distribution.map((row) => (
                <button
                  key={row.star}
                  type="button"
                  onClick={() => {
                    const val = String(row.star);
                    setRatingFilter((prev) => (prev === val ? "" : val));
                    setPage(1);
                  }}
                  className={`flex w-full items-center gap-3 rounded-lg px-2 py-1 text-left transition-colors hover:bg-surface-muted/70 cursor-pointer ${
                    ratingFilter === String(row.star)
                      ? "bg-brand/10 ring-1 ring-brand/30"
                      : ""
                  }`}
                >
                  <span className="flex w-11 shrink-0 items-center gap-1 font-mono text-xs font-semibold text-foreground">
                    <span>{row.star}</span>
                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  </span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        row.star >= 4
                          ? "bg-emerald-500"
                          : row.star === 3
                            ? "bg-amber-400"
                            : "bg-rose-500"
                      }`}
                      style={{ width: `${Math.max(row.count > 0 ? 4 : 0, row.pct)}%` }}
                    />
                  </div>
                  <span className="w-14 shrink-0 text-right font-mono text-xs tabular-nums text-muted-foreground">
                    {row.count} ({row.pct}%)
                  </span>
                </button>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {feedback.type === "success" && (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Filter Pills + Search */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { key: "", label: "All Reviews" },
              { key: "PENDING", label: "Pending" },
              { key: "APPROVED", label: "Published" },
              { key: "REJECTED", label: "Hidden" },
            ].map((tab) => (
              <button
                key={tab.key || "all"}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.key as "" | ReviewStatus);
                  setPage(1);
                }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  statusFilter === tab.key
                    ? "bg-carbon text-white shadow-sm"
                    : "bg-surface-muted text-muted-foreground hover:bg-surface-muted/80 hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSearch(searchInput.trim());
                setPage(1);
              }}
              className="flex w-full items-center gap-2 sm:w-auto"
            >
              <SearchInput
                value={searchInput}
                onChange={setSearchInput}
                onClear={() => {
                  setSearch("");
                  setPage(1);
                }}
                placeholder="Search review, product, or buyer..."
                containerClassName="w-full sm:w-64"
              />
              <Button type="submit" size="sm" variant="outline">
                Search
              </Button>
            </form>
            <Select
              value={ratingFilter}
              onChange={(e) => {
                setRatingFilter(e.target.value);
                setPage(1);
              }}
              className="w-36"
            >
              <option value="">All Ratings</option>
              <option value="5">5 Stars Only</option>
              <option value="4">4 Stars</option>
              <option value="3">3 Stars</option>
              <option value="2">2 Stars</option>
              <option value="1">1 Star</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Reviews Stream */}
      <div className="space-y-3">
        {reviewsQuery.isLoading ? (
          <LeadCardListSkeleton count={4} />
        ) : reviewsQuery.isError ? (
          <Card>
            <CardContent className="p-6">
              <TableErrorState
                message={
                  reviewsQuery.error instanceof ApiClientError
                    ? reviewsQuery.error.message
                    : "Unable to load reviews."
                }
                onRetry={() => reviewsQuery.refetch()}
              />
            </CardContent>
          </Card>
        ) : reviews.length === 0 ? (
          <Card>
            <CardContent className="p-8">
              <TableEmptyState
                title="No reviews match this filter"
                description="Try switching rating or moderation status tabs to see verified buyer feedback."
              />
            </CardContent>
          </Card>
        ) : (
          reviews.map((rev) => {
            const statusCfg = STATUS_BADGE[rev.status];
            const isBusy = busyId === rev.id;

            return (
              <Card
                key={rev.id}
                className={`overflow-hidden transition-shadow hover:shadow-md ${
                  rev.status === "PENDING" ? "border-amber-200/80" : ""
                }`}
              >
                <CardContent className="space-y-4 p-5">
                  {/* Top Row: Buyer Avatar + Meta + Actions */}
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-carbon text-xs font-bold text-white shadow-sm">
                        {getInitials(rev.user.name)}
                      </div>
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-foreground">
                            {rev.user.name}
                          </p>
                          <Badge variant={statusCfg.variant}>
                            {statusCfg.label}
                          </Badge>
                          {rev.isVerifiedPurchase && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                              <ShieldCheck className="h-3 w-3" />
                              Verified Purchase
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1">
                            {rev.user.email}
                            <CopyButton
                              value={rev.user.email}
                              label="Copy email"
                            />
                          </span>
                          <span>·</span>
                          <span>{formatDateTime(rev.createdAt)}</span>
                          {rev.order && (
                            <>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-foreground">
                                Order #{rev.order.orderNumber}
                                <CopyButton
                                  value={rev.order.orderNumber}
                                  label="Copy order number"
                                />
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                      <div className="flex items-center gap-1.5 rounded-lg border border-border bg-surface-muted/60 px-2.5 py-1">
                        {renderStars(rev.rating)}
                        <span className="font-mono text-xs font-bold text-foreground">
                          {rev.rating}.0
                        </span>
                      </div>

                      {rev.status !== "APPROVED" && (
                        <Button
                          size="sm"
                          variant="outline"
                          loading={isBusy}
                          onClick={() =>
                            handleStatusChange(rev.id, "APPROVED")
                          }
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          <span>Approve</span>
                        </Button>
                      )}
                      {rev.status !== "REJECTED" && (
                        <Button
                          size="sm"
                          variant="outline"
                          loading={isBusy}
                          onClick={() =>
                            handleStatusChange(rev.id, "REJECTED")
                          }
                        >
                          <EyeOff className="h-3.5 w-3.5 text-amber-600" />
                          <span>Hide</span>
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant={rev.adminReply ? "outline" : "default"}
                        onClick={() => {
                          setReplyingTo(rev);
                          setReplyText(rev.adminReply ?? "");
                        }}
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        <span>{rev.adminReply ? "Edit Reply" : "Reply"}</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteReviewId(rev.id)}
                        aria-label="Delete review"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-red-600" />
                      </Button>
                    </div>
                  </div>

                  {/* Product Pill + Comment Body */}
                  <div className="rounded-xl border border-border/80 bg-surface-muted/30 p-3.5">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <Link
                        href={`/admin/products/${rev.product.id}`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white px-2.5 py-1 text-xs font-semibold text-foreground transition-colors hover:border-brand/50 hover:text-brand"
                      >
                        <Package className="h-3.5 w-3.5 text-brand" />
                        <span>{rev.product.name}</span>
                      </Link>
                      {rev.title && (
                        <span className="text-xs font-semibold text-foreground">
                          &ldquo;{rev.title}&rdquo;
                        </span>
                      )}
                    </div>
                    <p className="text-sm leading-relaxed text-foreground">
                      {rev.comment}
                    </p>
                  </div>

                  {/* Official OZYIN Support Reply */}
                  {rev.adminReply && (
                    <div className="rounded-xl border border-brand/25 bg-brand/5 p-3.5">
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand">
                          <Sparkles className="h-3.5 w-3.5" />
                          Official OZYIN Store Reply
                        </span>
                        {rev.adminRepliedAt && (
                          <span className="text-[11px] text-muted-foreground">
                            {formatDateTime(rev.adminRepliedAt)}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-foreground">
                        {rev.adminReply}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Pagination */}
      {meta && meta.totalPages > 1 && (
        <div className="flex items-center justify-between rounded-xl border border-border bg-surface px-4 py-3 text-xs text-muted-foreground">
          <span>
            Page {meta.page} of {meta.totalPages} ({meta.total} total reviews)
          </span>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Store Reply Modal */}
      <Dialog
        open={Boolean(replyingTo)}
        onClose={() => {
          setReplyingTo(null);
          setReplyText("");
        }}
        title={
          replyingTo
            ? `Reply to ${replyingTo.user.name}`
            : "Publish Store Reply"
        }
        description={
          replyingTo
            ? `Public response on ${replyingTo.product.name} (${replyingTo.rating}/5 stars)`
            : undefined
        }
        className="max-w-xl"
      >
        {replyingTo && (
          <form onSubmit={handleSaveReply} className="space-y-4">
            <div className="rounded-xl border border-border bg-surface-muted/50 p-3 text-xs text-muted-foreground">
              <div className="mb-1 flex items-center justify-between">
                {renderStars(replyingTo.rating)}
                <span className="font-mono">
                  {formatDateTime(replyingTo.createdAt)}
                </span>
              </div>
              <p className="text-sm text-foreground">{replyingTo.comment}</p>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Quick Reply Templates
              </span>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_REPLIES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => setReplyText(tpl.text)}
                    className="rounded-full border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-brand hover:text-brand cursor-pointer"
                  >
                    + {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="review-reply-box">Official Reply Message</Label>
              <RichTextEditor
                id="review-reply-box"
                compact
                outputFormat="text"
                value={replyText}
                onChange={setReplyText}
                placeholder="Write a helpful, courteous public reply from OZYIN Support..."
              />
              <p className="text-[11px] text-muted-foreground">
                Leave empty and save to remove an existing reply.
              </p>
            </div>

            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setReplyingTo(null);
                  setReplyText("");
                }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                loading={busyId === replyingTo.id}
              >
                <MessageSquare className="h-4 w-4" />
                <span>Publish Reply</span>
              </Button>
            </div>
          </form>
        )}
      </Dialog>

      <ConfirmDialog
        open={Boolean(confirmDeleteReviewId)}
        onClose={() => setConfirmDeleteReviewId(null)}
        onConfirm={() => {
          if (confirmDeleteReviewId) {
            void handleDelete(confirmDeleteReviewId);
          }
        }}
        title="Delete Review"
        description="Delete this customer review permanently? This action cannot be undone."
        confirmLabel="Delete Review"
        loading={
          Boolean(confirmDeleteReviewId) && busyId === confirmDeleteReviewId
        }
      />
    </div>
  );
}
