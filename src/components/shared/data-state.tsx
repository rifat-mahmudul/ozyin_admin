"use client";

import { AlertCircle, Inbox, RotateCcw } from "lucide-react";
import { ReactNode } from "react";
import { Button } from "@/components/ui/button";

interface TableErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retrying?: boolean;
}

export function TableErrorState({
  title = "Unable to load data",
  message = "Something went wrong while fetching records. Please try again.",
  onRetry,
  retrying = false,
}: TableErrorStateProps) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-red-50 text-red-600">
        <AlertCircle className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-foreground">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-muted-foreground">{message}</p>
      {onRetry && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-4"
          onClick={onRetry}
          loading={retrying}
          loadingText="Retrying..."
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Retry
        </Button>
      )}
    </div>
  );
}

interface TableEmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  hasFilters?: boolean;
  onResetFilters?: () => void;
  action?: ReactNode;
}

export function TableEmptyState({
  icon,
  title,
  description,
  hasFilters = false,
  onResetFilters,
  action,
}: TableEmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-surface-subtle text-slate-400 border border-border/70">
        {icon ?? <Inbox className="h-5 w-5" />}
      </div>
      <h3 className="mt-3 text-sm font-semibold text-foreground">{title}</h3>
      {description && (
        <p className="mt-1 max-w-sm text-xs text-muted-foreground">
          {description}
        </p>
      )}
      {(hasFilters && onResetFilters) || action ? (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {hasFilters && onResetFilters && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onResetFilters}
            >
              Clear filters
            </Button>
          )}
          {action}
        </div>
      ) : null}
    </div>
  );
}
