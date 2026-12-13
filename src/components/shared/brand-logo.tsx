import Image from "next/image";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  onDark?: boolean;
}

export function BrandLogo({
  className,
  size = "md",
  onDark = false,
}: BrandLogoProps) {
  const sizeClasses = {
    sm: "h-7 w-[108px]",
    md: "h-9 w-[134px]",
    lg: "h-11 w-[166px]",
  }[size];

  return (
    <div
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden select-none",
        onDark
          ? "rounded-xl bg-white px-2.5 py-1 ring-1 ring-white/25 shadow-[0_6px_20px_-6px_rgba(250,81,0,0.45)]"
          : sizeClasses,
        className,
      )}
    >
      <div
        className={cn(
          "relative flex items-center justify-center overflow-hidden",
          onDark ? sizeClasses : "h-full w-full",
        )}
      >
        <Image
          src="/logo.png"
          alt="OZYIN"
          width={669}
          height={373}
          priority
          className="h-auto w-full scale-[1.24] object-contain"
        />
      </div>
    </div>
  );
}
