import { Badge } from "@/components/ui/badge";
import type {
  CustomerRiskSummary,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "@/types/api";

const ORDER_STATUS_META: Record<
  OrderStatus,
  {
    label: string;
    variant: "default" | "neutral" | "success" | "warning" | "danger";
  }
> = {
  PENDING: { label: "Pending", variant: "warning" },
  CONFIRMED: { label: "Confirmed", variant: "default" },
  PROCESSING: { label: "Processing", variant: "default" },
  PACKED: { label: "Packed", variant: "neutral" },
  SHIPPED: { label: "Shipped", variant: "neutral" },
  DELIVERED: { label: "Delivered", variant: "success" },
  CANCELLED: { label: "Cancelled", variant: "danger" },
  RETURN_REQUESTED: { label: "Return Req.", variant: "warning" },
  RETURNED: { label: "Returned", variant: "danger" },
  REFUNDED: { label: "Refunded", variant: "danger" },
};

const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  {
    label: string;
    variant: "default" | "neutral" | "success" | "warning" | "danger";
  }
> = {
  UNPAID: { label: "Unpaid", variant: "neutral" },
  PENDING: { label: "Pending Verify", variant: "warning" },
  PAID: { label: "Paid", variant: "success" },
  FAILED: { label: "Failed", variant: "danger" },
  PARTIALLY_REFUNDED: { label: "Partial Refund", variant: "warning" },
  REFUNDED: { label: "Refunded", variant: "danger" },
};

const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  COD: "Cash on Delivery",
  BKASH: "bKash",
  NAGAD: "Nagad",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const meta = ORDER_STATUS_META[status];
  return <Badge variant={meta.variant}>{meta.label}</Badge>;
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const meta = PAYMENT_STATUS_META[status];
  return <Badge variant={meta.variant}>{meta.label}</Badge>;
}

const RISK_META: Record<
  CustomerRiskSummary["riskLevel"],
  {
    label: string;
    variant: "default" | "neutral" | "success" | "warning" | "danger";
  }
> = {
  BLACKLISTED: { label: "Blacklisted", variant: "danger" },
  HIGH_RISK: { label: "High Risk", variant: "danger" },
  MEDIUM_RISK: { label: "Medium Risk", variant: "warning" },
  LOW_RISK: { label: "Safe Buyer", variant: "success" },
  NEW: { label: "New Buyer", variant: "neutral" },
};

export function CustomerRiskBadge({
  risk,
}: {
  risk?: CustomerRiskSummary | null;
}) {
  if (!risk) return null;
  const meta = RISK_META[risk.riskLevel];
  const detail =
    risk.blockMode === "ADVANCE_ONLY"
      ? "Advance Only"
      : risk.returnedCount > 0
        ? `${risk.returnedCount} ret / ${risk.totalOrders} ord`
        : risk.totalOrders > 0
          ? `${risk.deliveredCount}/${risk.totalOrders} ok`
          : "";
  return (
    <Badge variant={meta.variant} className="text-[10px]">
      {meta.label}
      {detail ? ` · ${detail}` : ""}
    </Badge>
  );
}

export function formatPaymentMethod(method: PaymentMethod): string {
  return PAYMENT_METHOD_LABEL[method] ?? method;
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["CONFIRMED", "PROCESSING", "PACKED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "PACKED", "SHIPPED", "CANCELLED"],
  PROCESSING: ["PACKED", "SHIPPED", "CANCELLED"],
  PACKED: ["SHIPPED", "DELIVERED", "CANCELLED"],
  SHIPPED: ["DELIVERED", "RETURN_REQUESTED", "RETURNED"],
  DELIVERED: ["RETURN_REQUESTED", "RETURNED", "REFUNDED"],
  RETURN_REQUESTED: ["RETURNED", "DELIVERED", "REFUNDED"],
  RETURNED: ["REFUNDED"],
  CANCELLED: [],
  REFUNDED: [],
};
