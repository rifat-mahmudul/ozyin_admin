import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { ButtonHTMLAttributes, forwardRef } from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-all duration-150 ease-out active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/45 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-gradient-to-b from-[#ff5d14] to-brand text-brand-foreground shadow-[0_1px_2px_rgba(250,81,0,0.35),inset_0_1px_0_rgba(255,255,255,0.18)] hover:from-brand hover:to-brand-hover",
        secondary:
          "bg-surface-muted text-foreground hover:bg-zinc-200/85",
        outline:
          "border border-border bg-surface text-foreground shadow-[0_1px_2px_rgba(12,14,20,0.03)] hover:border-slate-300 hover:bg-surface-muted/60",
        ghost:
          "text-muted-foreground hover:bg-surface-muted hover:text-foreground",
        destructive:
          "bg-red-600 text-white shadow-xs hover:bg-red-700",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-10 rounded-xl px-5",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
  loadingText?: string;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant, size, loading, loadingText, disabled, children, ...props },
    ref,
  ) => (
    <button
      ref={ref}
      disabled={disabled || loading}
      aria-busy={loading ? "true" : undefined}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    >
      {loading ? (
        <>
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
          {loadingText ?? (size === "icon" ? null : children)}
        </>
      ) : (
        children
      )}
    </button>
  ),
);

Button.displayName = "Button";
