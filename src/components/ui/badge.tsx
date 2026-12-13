import { cva, type VariantProps } from "class-variance-authority";
import { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight transition-colors",
  {
    variants: {
      variant: {
        default: "border-brand-border/80 bg-brand-soft text-brand",
        neutral: "border-border bg-surface-muted text-slate-700",
        success: "border-emerald-200/90 bg-emerald-50 text-emerald-700",
        warning: "border-amber-200/90 bg-amber-50 text-amber-800",
        danger: "border-red-200/90 bg-red-50 text-red-700",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  },
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
