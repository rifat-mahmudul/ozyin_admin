import { HTMLAttributes } from "react";
import { BrandLogo } from "@/components/shared/brand-logo";
import { cn } from "@/lib/utils";

export function Skeleton({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("skeleton-shimmer rounded-lg", className)}
      {...props}
    />
  );
}

export function SkeletonDark({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("skeleton-shimmer-dark rounded-lg", className)}
      {...props}
    />
  );
}

export function KpiRowSkeleton({ count = 4 }: { count?: number }) {
  const gridCols =
    count === 5
      ? "sm:grid-cols-2 lg:grid-cols-5"
      : count === 3
        ? "sm:grid-cols-3"
        : "sm:grid-cols-2 xl:grid-cols-4";

  return (
    <div className={cn("grid grid-cols-1 gap-4", gridCols)}>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-2xl border border-border/90 bg-surface p-5 shadow-[0_1px_3px_rgba(12,14,20,0.03)]"
        >
          <div className="flex items-center justify-between">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-8 w-8 rounded-xl" />
          </div>
          <Skeleton className="mt-4 h-7 w-28" />
          <Skeleton className="mt-2 h-3 w-36 max-w-full" />
        </div>
      ))}
    </div>
  );
}

export function ChartSkeleton() {
  const barHeights = [42, 68, 54, 82, 61, 90, 74, 58, 86, 66, 94, 78];
  return (
    <div className="overflow-hidden rounded-2xl border border-border/90 bg-surface shadow-[0_1px_3px_rgba(12,14,20,0.03)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-6 py-4">
        <div className="space-y-2">
          <Skeleton className="h-4 w-56" />
          <Skeleton className="h-3 w-72 max-w-full" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-7 w-36 rounded-lg" />
          <Skeleton className="h-6 w-24 rounded-full" />
        </div>
      </div>
      <div className="space-y-4 p-6">
        <Skeleton className="h-10 w-full rounded-xl" />
        <div className="flex h-60 items-end gap-2.5 rounded-xl border border-border/60 bg-surface-subtle/40 px-5 py-4">
          <div className="flex h-full flex-col justify-between py-2 pr-2">
            <Skeleton className="h-2.5 w-10" />
            <Skeleton className="h-2.5 w-8" />
            <Skeleton className="h-2.5 w-10" />
            <Skeleton className="h-2.5 w-6" />
          </div>
          {barHeights.map((pct, i) => (
            <div key={i} className="flex flex-1 flex-col items-center gap-2 h-full justify-end">
              <div className="flex w-full items-end gap-1 h-44">
                <Skeleton className="w-1/2 rounded-t-md" style={{ height: `${pct}%` }} />
                <Skeleton
                  className="w-1/2 rounded-t-md opacity-75"
                  style={{ height: `${Math.max(20, pct - 18)}%` }}
                />
              </div>
              <Skeleton className="h-2.5 w-8" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function BreakdownChartsSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="rounded-2xl border border-border/90 bg-surface p-6 space-y-5">
        <Skeleton className="h-4 w-40" />
        <div className="flex justify-center py-2">
          <Skeleton className="h-36 w-36 rounded-full" />
        </div>
        <div className="space-y-2.5">
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
      </div>
      <div className="rounded-2xl border border-border/90 bg-surface p-6 space-y-5">
        <Skeleton className="h-4 w-40" />
        <div className="space-y-2 pt-2">
          <div className="flex justify-between">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="h-4 w-full rounded-full" />
        </div>
        <div className="space-y-3 pt-2">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      </div>
      <div className="rounded-2xl border border-border/90 bg-surface p-6 space-y-4">
        <Skeleton className="h-4 w-44" />
        {Array.from({ length: 5 }).map((_, idx) => (
          <div key={idx} className="space-y-1.5">
            <div className="flex justify-between">
              <Skeleton className="h-3 w-32" />
              <Skeleton className="h-3 w-16" />
            </div>
            <Skeleton className="h-2 w-full rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function TableRowsSkeleton({
  rows = 6,
  cols = 5,
}: {
  rows?: number;
  cols?: number;
}) {
  return (
    <div className="space-y-3 p-5">
      <div className="flex items-center gap-4 border-b border-border/80 pb-3">
        {Array.from({ length: cols }).map((_, idx) => (
          <Skeleton key={idx} className="h-3 flex-1 rounded" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <div
          key={rowIdx}
          className="flex items-center gap-4 border-b border-border/40 py-2.5 last:border-b-0"
        >
          <div className="flex items-center gap-3 w-48 shrink-0">
            <Skeleton className="h-9 w-9 shrink-0 rounded-xl" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-2.5 w-20" />
            </div>
          </div>
          {Array.from({ length: Math.max(1, cols - 1) }).map((_, colIdx) => (
            <Skeleton
              key={colIdx}
              className={cn(
                "h-4 flex-1",
                colIdx === cols - 2 && "max-w-[96px] ml-auto",
              )}
            />
          ))}
        </div>
      ))}
      <div className="flex items-center justify-between pt-2">
        <Skeleton className="h-3.5 w-28" />
        <div className="flex gap-2">
          <Skeleton className="h-8 w-20 rounded-lg" />
          <Skeleton className="h-8 w-20 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

export function LeadCardListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3.5">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-2xl border border-border/90 bg-surface p-5 shadow-[0_1px_2px_rgba(12,14,20,0.03)]"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3.5 flex-1">
              <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
              <div className="flex-1 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="h-5 w-24 rounded-full" />
                  <Skeleton className="h-5 w-20 rounded-full" />
                </div>
                <Skeleton className="h-3.5 w-72 max-w-full" />
                <div className="flex flex-wrap gap-2 pt-0.5">
                  <Skeleton className="h-7 w-44 rounded-lg" />
                  <Skeleton className="h-7 w-36 rounded-lg" />
                </div>
              </div>
            </div>
            <div className="flex flex-col items-start gap-2.5 lg:items-end shrink-0">
              <Skeleton className="h-6 w-24" />
              <div className="flex flex-wrap gap-2">
                <Skeleton className="h-8 w-28 rounded-xl" />
                <Skeleton className="h-8 w-28 rounded-xl" />
                <Skeleton className="h-8 w-24 rounded-xl" />
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function AnalyticsPageSkeleton() {
  return (
    <div className="space-y-6">
      <KpiRowSkeleton count={4} />
      <KpiRowSkeleton count={3} />
      <Skeleton className="h-20 w-full rounded-2xl" />
      <ChartSkeleton />
      <BreakdownChartsSkeleton />
      <div className="rounded-2xl border border-border/90 bg-surface">
        <TableRowsSkeleton rows={5} cols={6} />
      </div>
    </div>
  );
}

export function AnalyticsFullPageSkeleton() {
  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-7 w-60" />
          <Skeleton className="h-4 w-88 max-w-full" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Skeleton className="h-9 w-52 rounded-xl" />
          <Skeleton className="h-9 w-36 rounded-xl" />
        </div>
      </div>
      <AnalyticsPageSkeleton />
    </div>
  );
}

export function LeadCardsPageSkeleton() {
  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <Skeleton className="h-9 w-24 rounded-xl" />
      </div>
      <KpiRowSkeleton count={5} />
      <div className="rounded-2xl border border-border/90 bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            <Skeleton className="h-8 w-24 rounded-full" />
            <Skeleton className="h-8 w-32 rounded-full" />
            <Skeleton className="h-8 w-36 rounded-full" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-10 w-60 rounded-xl" />
            <Skeleton className="h-10 w-36 rounded-xl" />
          </div>
        </div>
      </div>
      <LeadCardListSkeleton count={4} />
    </div>
  );
}

export function ReviewsPageSkeleton() {
  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <Skeleton className="h-9 w-24 rounded-xl" />
      </div>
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
      <div className="rounded-2xl border border-border/90 bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            <Skeleton className="h-8 w-24 rounded-full" />
            <Skeleton className="h-8 w-20 rounded-full" />
            <Skeleton className="h-8 w-24 rounded-full" />
            <Skeleton className="h-8 w-20 rounded-full" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-10 w-64 rounded-xl" />
            <Skeleton className="h-10 w-36 rounded-xl" />
          </div>
        </div>
      </div>
      <LeadCardListSkeleton count={4} />
    </div>
  );
}

export function SettingsFullPageSkeleton() {
  return (
    <div className="w-full space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <SettingsPageSkeleton />
    </div>
  );
}

export function TableListPageSkeleton({ cols = 6 }: { cols?: number }) {
  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-7 w-52" />
          <Skeleton className="h-4 w-88 max-w-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-24 rounded-xl" />
          <Skeleton className="h-9 w-36 rounded-xl" />
        </div>
      </div>
      <div className="rounded-2xl border border-border/90 bg-surface p-4">
        <div className="grid gap-3 md:grid-cols-4">
          <Skeleton className="h-10 md:col-span-2 rounded-xl" />
          <Skeleton className="h-10 rounded-xl" />
          <Skeleton className="h-10 rounded-xl" />
        </div>
      </div>
      <div className="rounded-2xl border border-border/90 bg-surface">
        <TableRowsSkeleton rows={7} cols={cols} />
      </div>
    </div>
  );
}

export function SplitFormTableSkeleton() {
  return (
    <div className="w-full space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-52" />
        <Skeleton className="h-4 w-88 max-w-full" />
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-border/90 bg-surface p-5 space-y-4 lg:col-span-4">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-10 w-full rounded-xl" />
          <Skeleton className="h-10 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-10 w-full rounded-xl" />
        </div>
        <div className="rounded-2xl border border-border/90 bg-surface lg:col-span-8">
          <div className="flex items-center justify-between border-b border-border/70 px-5 py-4">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-8 w-44 rounded-xl" />
          </div>
          <TableRowsSkeleton rows={6} cols={5} />
        </div>
      </div>
    </div>
  );
}

export function SettingsPageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-72 w-full rounded-2xl" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
      <Skeleton className="h-64 w-full rounded-2xl" />
      <Skeleton className="h-52 w-full rounded-2xl" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-44 w-full rounded-2xl" />
        <Skeleton className="h-44 w-full rounded-2xl" />
      </div>
    </div>
  );
}

export function WorkspaceSkeleton() {
  return (
    <div className="w-full space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <Skeleton className="h-9 w-36 rounded-xl" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <Skeleton className="h-56 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
        <div className="space-y-6 lg:col-span-4">
          <Skeleton className="h-72 w-full rounded-2xl" />
          <Skeleton className="h-44 w-full rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

export function FullPageListSkeleton() {
  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-28 rounded-xl" />
          <Skeleton className="h-9 w-36 rounded-xl" />
        </div>
      </div>
      <KpiRowSkeleton count={4} />
      <div className="rounded-2xl border border-border/90 bg-surface p-5">
        <div className="grid gap-3 md:grid-cols-4">
          <Skeleton className="h-10 md:col-span-2 rounded-xl" />
          <Skeleton className="h-10 rounded-xl" />
          <Skeleton className="h-10 rounded-xl" />
        </div>
      </div>
      <div className="rounded-2xl border border-border/90 bg-surface">
        <TableRowsSkeleton rows={6} cols={6} />
      </div>
    </div>
  );
}

export function DashboardOverviewSkeleton() {
  return (
    <div className="w-full space-y-6">
      {/* Page Title */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-7 w-52" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-24 rounded-xl" />
          <Skeleton className="h-9 w-36 rounded-xl" />
        </div>
      </div>      

      {/* 4 Executive Financial KPI Cards */}
      <KpiRowSkeleton count={4} />

      {/* Recent Orders + Watchlist Split */}
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="rounded-2xl border border-border/90 bg-surface xl:col-span-7">
          <div className="flex items-center justify-between border-b border-border/70 px-6 py-4">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-8 w-24 rounded-lg" />
          </div>
          <TableRowsSkeleton rows={5} cols={5} />
        </div>
        <div className="rounded-2xl border border-border/90 bg-surface p-5 xl:col-span-5">
          <div className="flex items-center justify-between border-b border-border/70 pb-3.5">
            <Skeleton className="h-8 w-44 rounded-lg" />
            <Skeleton className="h-4 w-20" />
          </div>
          <div className="mt-4 space-y-2.5">
            {Array.from({ length: 5 }).map((_, idx) => (
              <Skeleton key={idx} className="h-14 w-full rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function RouteMatchedSkeleton({ pathname }: { pathname?: string }) {
  if (!pathname || pathname === "/admin") {
    return <DashboardOverviewSkeleton />;
  }
  if (pathname.startsWith("/admin/analytics")) {
    return <AnalyticsFullPageSkeleton />;
  }
  if (pathname.startsWith("/admin/abandoned-carts")) {
    return <LeadCardsPageSkeleton />;
  }
  if (pathname.startsWith("/admin/reviews")) {
    return <ReviewsPageSkeleton />;
  }
  if (pathname.startsWith("/admin/settings")) {
    return <SettingsFullPageSkeleton />;
  }
  if (
    pathname.startsWith("/admin/brands") ||
    pathname.startsWith("/admin/categories")
  ) {
    return <SplitFormTableSkeleton />;
  }
  if (
    pathname.startsWith("/admin/orders/") ||
    pathname.startsWith("/admin/products/new") ||
    pathname.startsWith("/admin/products/")
  ) {
    return <WorkspaceSkeleton />;
  }
  if (
    pathname.startsWith("/admin/inventory") ||
    pathname.startsWith("/admin/customers") ||
    pathname.startsWith("/admin/product-views") ||
    pathname.startsWith("/admin/support") ||
    pathname.startsWith("/admin/careers")
  ) {
    return <FullPageListSkeleton />;
  }
  return <TableListPageSkeleton cols={6} />;
}

export function DashboardShellSkeleton({
  pathname,
}: {
  pathname?: string;
}) {
  return (
    <div className="relative flex min-h-screen bg-background">
      {/* Top Indeterminate Progress Bar */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2.5px] overflow-hidden bg-transparent">
        <div className="animate-top-progress h-full w-1/2 rounded-full bg-gradient-to-r from-brand/40 via-brand to-orange-400" />
      </div>

      {/* Calm Carbon Sidebar Shell */}
      <aside className="hidden w-[256px] shrink-0 flex-col justify-between border-r border-carbon bg-carbon p-5 lg:flex">
        <div className="space-y-7">
          <div className="flex items-center justify-between">
            <BrandLogo onDark size="sm" />
          </div>
          <div className="space-y-1.5">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="flex h-9 items-center gap-3 rounded-xl px-3"
              >
                <div className="h-4 w-4 rounded bg-white/10" />
                <div
                  className="h-3 rounded bg-white/10"
                  style={{ width: `${55 + ((idx * 17) % 35)}%` }}
                />
              </div>
            ))}
          </div>
        </div>
        <div className="h-12 rounded-xl border border-white/10 bg-white/[0.03]" />
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Calm Sticky Topbar */}
        <header className="flex h-16 items-center justify-between border-b border-border/80 bg-surface/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <Skeleton className="h-4 w-36" />
          </div>
          <div className="flex items-center gap-3">
            <Skeleton className="hidden h-9 w-52 rounded-xl sm:block" />
            <Skeleton className="h-8 w-8 rounded-full" />
            <Skeleton className="h-8 w-24 rounded-xl" />
          </div>
        </header>

        <main className="w-full flex-1 p-4 sm:p-5 lg:p-6">
          <RouteMatchedSkeleton pathname={pathname} />
        </main>
      </div>
    </div>
  );
}
