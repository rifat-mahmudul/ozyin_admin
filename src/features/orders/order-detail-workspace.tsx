"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  MapPin,
  PackageCheck,
  Printer,
  Save,
  User,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { CopyButton } from "@/components/shared/copy-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { WorkspaceSkeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { ApiClientError } from "@/lib/api-client";
import { formatBdt } from "@/lib/utils";
import {
  fetchAdminOrder,
  updateAdminOrderNote,
  updateAdminOrderStatus,
} from "@/services/orders.service";
import { verifyAdminPayment } from "@/services/payments.service";
import { upsertBlockedPhone } from "@/services/risk.service";
import type { OrderStatus, PhoneBlockMode } from "@/types/api";
import {
  CustomerRiskBadge,
  formatDateTime,
  formatPaymentMethod,
  ORDER_TRANSITIONS,
  OrderStatusBadge,
  PaymentStatusBadge,
} from "./order-badges";

export function OrderDetailWorkspace() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();

  const orderQuery = useQuery({
    queryKey: ["admin-order", id],
    queryFn: () => fetchAdminOrder(id),
    enabled: Boolean(id),
  });

  const order = orderQuery.data;

  const [nextStatus, setNextStatus] = useState<"" | OrderStatus>("");
  const [statusNote, setStatusNote] = useState("");
  const [restockOnReturn, setRestockOnReturn] = useState(true);
  const [courierLossAmount, setCourierLossAmount] = useState("");
  const [statusFeedback, setStatusFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [savingStatus, setSavingStatus] = useState(false);

  const [blockModeDraft, setBlockModeDraft] = useState<PhoneBlockMode>("ADVANCE_ONLY");
  const [blockReason, setBlockReason] = useState("");
  const [blockingPhone, setBlockingPhone] = useState(false);
  const [blockFeedback, setBlockFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [showBlockForm, setShowBlockForm] = useState(false);

  const [noteDraft, setNoteDraft] = useState<string | null>(null);
  const [savingNote, setSavingNote] = useState(false);
  const [noteSavedMsg, setNoteSavedMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [confirmPaymentAction, setConfirmPaymentAction] = useState<
    "FAILED" | "PARTIALLY_REFUNDED" | "REFUNDED" | null
  >(null);

  const [gatewayTxId, setGatewayTxId] = useState("");
  const [verifyNote, setVerifyNote] = useState("");
  const [autoConfirmOrder, setAutoConfirmOrder] = useState(true);
  const [verifyingPayment, setVerifyingPayment] = useState(false);
  const [paymentFeedback, setPaymentFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [copiedField, setCopiedField] = useState<"phone" | "shipping" | null>(
    null,
  );

  const handleCopyText = async (key: "phone" | "shipping", value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      window.setTimeout(() => {
        setCopiedField((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      // Clipboard API unavailable in non-secure context
    }
  };

  if (orderQuery.isLoading) {
    return <WorkspaceSkeleton />;
  }

  if (orderQuery.isError || !order) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-base font-semibold text-foreground">
              Order not found
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              The order could not be loaded or does not exist.
            </p>
            <Link href="/admin/orders" className="mt-4 inline-flex">
              <Button variant="outline">Back to orders</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const allowedTransitions = ORDER_TRANSITIONS[order.status] ?? [];
  const selectedNext =
    nextStatus && allowedTransitions.includes(nextStatus)
      ? nextStatus
      : allowedTransitions[0] ?? "";

  const currentInternalNote =
    noteDraft !== null ? noteDraft : order.internalNote ?? "";

  const refreshOrder = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin-order", id] }),
      queryClient.invalidateQueries({ queryKey: ["admin-orders"] }),
      queryClient.invalidateQueries({ queryKey: ["admin-payments"] }),
      queryClient.invalidateQueries({ queryKey: ["admin", "inventory"] }),
      queryClient.invalidateQueries({ queryKey: ["admin", "overview"] }),
      queryClient.invalidateQueries({ queryKey: ["analytics-overview"] }),
      queryClient.invalidateQueries({ queryKey: ["analytics-financial"] }),
    ]);
  };

  const handleStatusUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNext) return;
    setSavingStatus(true);
    setStatusFeedback(null);
    try {
      await updateAdminOrderStatus(order.id, {
        status: selectedNext,
        note: statusNote.trim() || undefined,
        restockOnReturn:
          selectedNext === "RETURNED" ? restockOnReturn : undefined,
        courierLossAmount:
          selectedNext === "RETURNED" && Number(courierLossAmount) > 0
            ? Number(courierLossAmount)
            : undefined,
      });
      setStatusNote("");
      setCourierLossAmount("");
      setNextStatus("");
      setStatusFeedback({
        type: "success",
        text: `Order updated to ${selectedNext}.`,
      });
      await refreshOrder();
    } catch (err) {
      setStatusFeedback({
        type: "error",
        text:
          err instanceof ApiClientError
            ? err.message
            : "Failed to update order status.",
      });
    } finally {
      setSavingStatus(false);
    }
  };

  const handleSaveInternalNote = async () => {
    setSavingNote(true);
    setNoteSavedMsg(null);
    try {
      await updateAdminOrderNote(
        order.id,
        currentInternalNote.trim() || null,
      );
      setNoteSavedMsg({ type: "success", text: "Internal note saved." });
      await refreshOrder();
    } catch (err) {
      setNoteSavedMsg({
        type: "error",
        text:
          err instanceof ApiClientError
            ? err.message
            : "Failed to save note.",
      });
    } finally {
      setSavingNote(false);
    }
  };

  const handleVerifyPayment = async (
    targetStatus: "PAID" | "FAILED" | "PARTIALLY_REFUNDED" | "REFUNDED",
  ) => {
    if (!order.payment) return;
    setVerifyingPayment(true);
    setPaymentFeedback(null);
    try {
      await verifyAdminPayment(order.payment.id, {
        status: targetStatus,
        gatewayTransactionId: gatewayTxId.trim() || undefined,
        verificationNote: verifyNote.trim() || undefined,
        autoConfirmOrder: targetStatus === "PAID" ? autoConfirmOrder : false,
      });
      setPaymentFeedback({
        type: "success",
        text: `Payment marked ${targetStatus}.`,
      });
      await refreshOrder();
    } catch (err) {
      setPaymentFeedback({
        type: "error",
        text:
          err instanceof ApiClientError
            ? err.message
            : "Unable to update payment verification.",
      });
    } finally {
      setVerifyingPayment(false);
    }
  };

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link href="/admin/orders">
            <Button variant="outline" size="icon" aria-label="Back to orders">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-mono text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                {order.orderNumber}
              </h1>
              <CopyButton
                value={order.orderNumber}
                label="Order #"
                className="print:hidden"
              />
              <OrderStatusBadge status={order.status} />
              {order.payment && (
                <PaymentStatusBadge status={order.payment.status} />
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Placed on {formatDateTime(order.createdAt)} · Last updated{" "}
              {formatDateTime(order.updatedAt)}
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          className="print:hidden"
          onClick={() => window.print()}
        >
          <Printer className="h-4 w-4" />
          <span>Print Invoice</span>
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left 2 Columns: Items, Financials, History */}
        <div className="space-y-6 lg:col-span-2">
          {/* Items Breakdown */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <PackageCheck className="h-4 w-4 text-brand" />
                <span>Order Items ({order.items.length})</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product / Variant</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead>Unit Price</TableHead>
                    <TableHead>Qty</TableHead>
                    <TableHead className="text-right">Line Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {order.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <p className="font-medium text-foreground">
                          {item.productName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {item.variantName}
                        </p>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        <div className="inline-flex items-center gap-1">
                          <span>{item.sku}</span>
                          <CopyButton value={item.sku} iconOnly className="print:hidden" />
                        </div>
                      </TableCell>
                      <TableCell>{formatBdt(item.unitPrice)}</TableCell>
                      <TableCell>{item.quantity}</TableCell>
                      <TableCell className="text-right font-semibold">
                        {formatBdt(item.lineTotal)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <div className="mt-4 space-y-1.5 border-t border-border pt-4 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span>{formatBdt(order.subtotalAmount)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>
                    Delivery Charge (
                    {order.deliveryZone === "INSIDE_DHAKA"
                      ? "Inside Dhaka"
                      : "Outside Dhaka"}
                    )
                    {order.freeDeliveryApplied && (
                      <span className="ml-1.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                        FREE DELIVERY OFFER
                      </span>
                    )}
                  </span>
                  <span>{formatBdt(order.deliveryCharge)}</span>
                </div>
                {Number(order.discountAmount) > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>
                      Discount
                      {[order.offerTitle, order.bundleName, order.couponCode]
                        .filter(Boolean)
                        .length > 0
                        ? ` (${[
                            order.offerTitle,
                            order.bundleName,
                            order.couponCode,
                          ]
                            .filter(Boolean)
                            .join(" + ")})`
                        : ""}
                    </span>
                    <span>-{formatBdt(order.discountAmount)}</span>
                  </div>
                )}
                {(order.utmSource || order.utmCampaign) && (
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Marketing Attribution</span>
                    <span className="font-mono">
                      {[order.utmSource, order.utmMedium, order.utmCampaign]
                        .filter(Boolean)
                        .join(" / ")}
                    </span>
                  </div>
                )}
                <div className="flex justify-between border-t border-border pt-2 text-base font-bold text-foreground">
                  <span>Total ({order.currency})</span>
                  <span>{formatBdt(order.totalAmount)}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Status Timeline */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-brand" />
                <span>Order Status Timeline</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {order.statusHistory.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-start justify-between gap-4 border-l-2 border-brand-border pl-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {entry.fromStatus && (
                          <>
                            <OrderStatusBadge status={entry.fromStatus} />
                            <span className="text-xs text-muted-foreground">
                              →
                            </span>
                          </>
                        )}
                        <OrderStatusBadge status={entry.toStatus} />
                      </div>
                      {entry.note && (
                        <p className="text-xs text-foreground">{entry.note}</p>
                      )}
                      {entry.changedBy && (
                        <p className="text-[11px] text-muted-foreground">
                          By {entry.changedBy.name} ({entry.changedBy.role})
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {formatDateTime(entry.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Actions, Payment, Customer, Internal Notes */}
        <div className="space-y-6 lg:sticky lg:top-22 lg:self-start print:hidden">
          {/* Update Order Status */}
          <Card>
            <CardHeader>
              <CardTitle>Fulfillment & Status</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {allowedTransitions.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  This order is in a terminal state ({order.status}) with no further transitions available.
                </p>
              ) : (
                <form onSubmit={handleStatusUpdate} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="nextStatus">Move to status</Label>
                    <Select
                      id="nextStatus"
                      value={selectedNext}
                      onChange={(e) =>
                        setNextStatus(e.target.value as OrderStatus)
                      }
                    >
                      {allowedTransitions.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </Select>
                  </div>

                  {selectedNext === "RETURNED" && (
                    <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                      <label className="flex items-center gap-2 text-xs text-foreground">
                        <input
                          type="checkbox"
                          checked={restockOnReturn}
                          onChange={(e) => setRestockOnReturn(e.target.checked)}
                          className="rounded border-border accent-brand"
                        />
                        <span>Restock returned units back into inventory</span>
                      </label>
                      <div className="space-y-1">
                        <Label htmlFor="courierLossAmount" className="text-xs">
                          Return Courier Loss (BDT, optional)
                        </Label>
                        <Input
                          id="courierLossAmount"
                          type="number"
                          min="0"
                          step="1"
                          value={courierLossAmount}
                          onChange={(e) => setCourierLossAmount(e.target.value)}
                          placeholder="e.g. 120 (auto-logged in Expenses P&L)"
                        />
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="statusNote">Timeline note (optional)</Label>
                    <Input
                      id="statusNote"
                      value={statusNote}
                      onChange={(e) => setStatusNote(e.target.value)}
                      placeholder="e.g. Dispatched via Steadfast #ST-4491"
                    />
                  </div>

                  {statusFeedback && (
                    <p
                      className={
                        statusFeedback.type === "success"
                          ? "text-xs font-medium text-emerald-700"
                          : "text-xs font-medium text-red-600"
                      }
                    >
                      {statusFeedback.text}
                    </p>
                  )}

                  <Button
                    type="submit"
                    className="w-full"
                    disabled={!selectedNext}
                    loading={savingStatus}
                    loadingText="Updating..."
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Mark as {selectedNext}</span>
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>

          {/* Payment Verification */}
          {order.payment && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-brand" />
                    <span>Payment</span>
                  </span>
                  <PaymentStatusBadge status={order.payment.status} />
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-surface-muted/70 p-3">
                  <div>
                    <p className="text-muted-foreground">Method</p>
                    <p className="font-semibold text-foreground">
                      {formatPaymentMethod(order.payment.method)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Amount</p>
                    <p className="font-semibold text-foreground">
                      {formatBdt(order.payment.amount)}
                    </p>
                  </div>
                  {order.payment.customerTransactionRef && (
                    <div className="col-span-2">
                      <p className="text-muted-foreground">Customer TrxID</p>
                      <div className="flex items-center gap-1.5">
                        <p className="font-mono font-semibold text-foreground">
                          {order.payment.customerTransactionRef}
                        </p>
                        <CopyButton
                          value={order.payment.customerTransactionRef}
                          iconOnly
                        />
                      </div>
                    </div>
                  )}
                  {order.payment.gatewayTransactionId && (
                    <div className="col-span-2">
                      <p className="text-muted-foreground">Gateway TrxID</p>
                      <div className="flex items-center gap-1.5">
                        <p className="font-mono font-semibold text-foreground">
                          {order.payment.gatewayTransactionId}
                        </p>
                        <CopyButton
                          value={order.payment.gatewayTransactionId}
                          iconOnly
                        />
                      </div>
                    </div>
                  )}
                  {order.payment.screenshotUrl &&
                    /^https?:\/\//i.test(order.payment.screenshotUrl) && (
                    <div className="col-span-2">
                      <a
                        href={order.payment.screenshotUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-brand hover:underline"
                      >
                        View payment proof screenshot →
                      </a>
                    </div>
                  )}
                </div>

                {order.payment.status !== "PAID" && (
                  <div className="space-y-2.5 border-t border-border pt-3">
                    <div className="space-y-1">
                      <Label htmlFor="gwTx">Gateway / Statement Ref</Label>
                      <Input
                        id="gwTx"
                        value={gatewayTxId}
                        onChange={(e) => setGatewayTxId(e.target.value)}
                        placeholder="Optional merchant settlement ID"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="verifyNote">Verification Note</Label>
                      <Input
                        id="verifyNote"
                        value={verifyNote}
                        onChange={(e) => setVerifyNote(e.target.value)}
                        placeholder="Matched merchant wallet or cash receipt"
                      />
                    </div>
                    {order.status === "PENDING" && (
                      <label className="flex items-center gap-2 text-xs text-foreground">
                        <input
                          type="checkbox"
                          checked={autoConfirmOrder}
                          onChange={(e) =>
                            setAutoConfirmOrder(e.target.checked)
                          }
                          className="rounded border-border accent-brand"
                        />
                        <span>Auto-confirm order when approved</span>
                      </label>
                    )}

                    {paymentFeedback && (
                      <p
                        className={
                          paymentFeedback.type === "success"
                            ? "font-medium text-emerald-700"
                            : "font-medium text-red-600"
                        }
                      >
                        {paymentFeedback.text}
                      </p>
                    )}

                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        className="flex-1"
                        loading={verifyingPayment}
                        loadingText="Verifying..."
                        onClick={() => handleVerifyPayment("PAID")}
                      >
                        Verify & Mark Paid
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        disabled={verifyingPayment}
                        onClick={() => setConfirmPaymentAction("FAILED")}
                      >
                        Reject
                      </Button>
                    </div>
                  </div>
                )}

                {order.payment.status === "PAID" && (
                  <div className="space-y-2 border-t border-border pt-3">
                    <div className="space-y-1">
                      <Label htmlFor="refundNote">Refund / Adjustment Note</Label>
                      <Input
                        id="refundNote"
                        value={verifyNote}
                        onChange={(e) => setVerifyNote(e.target.value)}
                        placeholder="e.g. Refunded via bKash to buyer"
                      />
                    </div>
                    {paymentFeedback && (
                      <p
                        className={
                          paymentFeedback.type === "success"
                            ? "font-medium text-emerald-700"
                            : "font-medium text-red-600"
                        }
                      >
                        {paymentFeedback.text}
                      </p>
                    )}
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="flex-1"
                        disabled={verifyingPayment}
                        onClick={() =>
                          setConfirmPaymentAction("PARTIALLY_REFUNDED")
                        }
                      >
                        Partial Refund
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        className="flex-1"
                        disabled={verifyingPayment}
                        onClick={() => setConfirmPaymentAction("REFUNDED")}
                      >
                        Full Refund (Admin)
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Customer & Shipping */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-4 w-4 text-brand" />
                <span>Customer & Shipping</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-foreground">
                    {order.customerName}
                  </p>
                  <CustomerRiskBadge risk={order.customerRisk} />
                </div>
                <p className="text-muted-foreground">{order.customerEmail}</p>
                <div className="mt-0.5 flex items-center justify-between gap-2">
                  <p className="font-mono text-muted-foreground">
                    {order.customerPhone}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyText("phone", order.customerPhone)
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-foreground transition-colors hover:border-brand/50 hover:text-brand cursor-pointer"
                  >
                    {copiedField === "phone" ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-600" />
                        <span className="text-emerald-700">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copy Phone</span>
                      </>
                    )}
                  </button>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-3">
                  <Link
                    href={`/admin/customers?search=${encodeURIComponent(order.customerEmail)}`}
                    className="font-medium text-brand hover:underline"
                  >
                    View customer profile →
                  </Link>
                  <button
                    type="button"
                    onClick={() => setShowBlockForm((prev) => !prev)}
                    className="inline-flex items-center gap-1 font-medium text-red-600 hover:underline"
                  >
                    <Ban className="h-3 w-3" />
                    <span>Restrict / Blacklist Phone</span>
                  </button>
                </div>

                {showBlockForm && (
                  <div className="mt-3 space-y-2 rounded-xl border border-red-200 bg-red-50/60 p-3">
                    <Select
                      value={blockModeDraft}
                      onChange={(e) =>
                        setBlockModeDraft(e.target.value as PhoneBlockMode)
                      }
                    >
                      <option value="ADVANCE_ONLY">
                        Disable COD (Advance Payment Required)
                      </option>
                      <option value="BLOCKED">
                        Block All Checkout Orders
                      </option>
                    </Select>
                    <Input
                      value={blockReason}
                      onChange={(e) => setBlockReason(e.target.value)}
                      placeholder="Reason (e.g. Repeated fake COD return)"
                    />
                    {blockFeedback && (
                      <p
                        className={
                          blockFeedback.type === "success"
                            ? "font-medium text-emerald-700"
                            : "font-medium text-red-600"
                        }
                      >
                        {blockFeedback.text}
                      </p>
                    )}
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        disabled={blockingPhone}
                        onClick={async () => {
                          if (blockReason.trim().length < 3) {
                            setBlockFeedback({
                              type: "error",
                              text: "Please enter a brief reason (3+ chars).",
                            });
                            return;
                          }
                          setBlockingPhone(true);
                          setBlockFeedback(null);
                          try {
                            await upsertBlockedPhone({
                              phone: order.customerPhone,
                              mode: blockModeDraft,
                              reason: blockReason.trim(),
                            });
                            await Promise.all([
                              refreshOrder(),
                              queryClient.invalidateQueries({
                                queryKey: ["blocked-phones"],
                              }),
                            ]);
                            setBlockFeedback({
                              type: "success",
                              text: "Phone risk rule saved.",
                            });
                            setBlockReason("");
                          } catch (err) {
                            setBlockFeedback({
                              type: "error",
                              text:
                                err instanceof ApiClientError
                                  ? err.message
                                  : "Unable to block phone.",
                            });
                          } finally {
                            setBlockingPhone(false);
                          }
                        }}
                      >
                        {blockingPhone ? "Saving..." : "Apply Rule"}
                      </Button>
                      <Link
                        href="/admin/risk"
                        className="inline-flex items-center text-xs font-medium text-muted-foreground hover:text-foreground"
                      >
                        Manage list →
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-border bg-surface-muted/50 p-3">
                <div className="mb-1.5 flex items-center justify-between gap-2 font-semibold text-foreground">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-brand" />
                    <span>Shipping Address</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const addressParts = [
                        order.shippingAddress.street,
                        order.shippingAddress.area,
                        order.shippingAddress.upazila,
                        order.shippingAddress.district,
                        order.shippingAddress.division,
                        order.shippingAddress.postalCode
                          ? `Postal: ${order.shippingAddress.postalCode}`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(", ");
                      const paymentLine =
                        order.payment?.status === "PAID"
                          ? "Paid (৳0 COD)"
                          : `Collect COD: ৳${order.totalAmount}`;
                      const payload = [
                        `Order: ${order.orderNumber}`,
                        `Name: ${order.shippingAddress.fullName}`,
                        `Phone: ${order.shippingAddress.phone}`,
                        `Address: ${addressParts}`,
                        `Zone: ${order.deliveryZone === "INSIDE_DHAKA" ? "Inside Dhaka" : "Outside Dhaka"}`,
                        `Amount: ${paymentLine}`,
                      ].join("\n");
                      void handleCopyText("shipping", payload);
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-foreground transition-colors hover:border-brand/50 hover:text-brand cursor-pointer"
                  >
                    {copiedField === "shipping" ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-600" />
                        <span className="text-emerald-700">Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>Copy Courier Info</span>
                      </>
                    )}
                  </button>
                </div>
                <p>{order.shippingAddress.fullName}</p>
                <p>{order.shippingAddress.phone}</p>
                <p>{order.shippingAddress.street}</p>
                <p>
                  {[
                    order.shippingAddress.area,
                    order.shippingAddress.upazila,
                    order.shippingAddress.district,
                    order.shippingAddress.division,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </p>
                {order.shippingAddress.postalCode && (
                  <p>Postal: {order.shippingAddress.postalCode}</p>
                )}
              </div>

              {order.customerNote && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <p className="font-semibold text-amber-800">Customer Note</p>
                  <p className="mt-0.5 text-amber-900">{order.customerNote}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Staff Internal Note */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Internal Staff Note</span>
                <Badge variant="neutral">Staff Only</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <RichTextEditor
                compact
                outputFormat="text"
                value={currentInternalNote}
                onChange={setNoteDraft}
                placeholder="Courier tracking details, call verification summary..."
              />
              {noteSavedMsg && (
                <p
                  className={
                    noteSavedMsg.type === "error"
                      ? "text-xs font-medium text-red-600"
                      : "text-xs font-medium text-emerald-700"
                  }
                >
                  {noteSavedMsg.text}
                </p>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full"
                onClick={handleSaveInternalNote}
                loading={savingNote}
                loadingText="Saving..."
              >
                <Save className="h-3.5 w-3.5" />
                <span>Save Internal Note</span>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirmPaymentAction !== null}
        onClose={() => setConfirmPaymentAction(null)}
        onConfirm={async () => {
          const action = confirmPaymentAction;
          if (!action) return;
          setConfirmPaymentAction(null);
          await handleVerifyPayment(action);
        }}
        loading={verifyingPayment}
        title={
          confirmPaymentAction === "FAILED"
            ? "Reject Payment Submission?"
            : confirmPaymentAction === "PARTIALLY_REFUNDED"
              ? "Record Partial Refund?"
              : "Issue Full Payment Refund?"
        }
        description={
          confirmPaymentAction === "FAILED"
            ? "This marks the payment submission as FAILED. Use this only if the transaction ID or screenshot could not be verified."
            : confirmPaymentAction === "PARTIALLY_REFUNDED"
              ? "This updates the ledger payment status to PARTIALLY_REFUNDED for reporting."
              : "This permanently marks the payment record as REFUNDED. Only admins can reverse refunded payment records."
        }
        confirmLabel={
          confirmPaymentAction === "FAILED"
            ? "Yes, Reject Payment"
            : confirmPaymentAction === "PARTIALLY_REFUNDED"
              ? "Confirm Partial Refund"
              : "Confirm Full Refund"
        }
      />
    </div>
  );
}
