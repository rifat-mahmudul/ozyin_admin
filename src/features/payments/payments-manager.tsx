"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  ExternalLink,
  RefreshCw,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { CopyButton } from "@/components/shared/copy-button";
import { TableEmptyState, TableErrorState } from "@/components/shared/data-state";
import { SearchInput } from "@/components/shared/search-input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { TableRowsSkeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import {
  formatDateTime,
  formatPaymentMethod,
  OrderStatusBadge,
  PaymentStatusBadge,
} from "@/features/orders/order-badges";
import { ApiClientError } from "@/lib/api-client";
import { formatBdt } from "@/lib/utils";
import {
  fetchAdminPayments,
  queryBkashPaymentAdmin,
  verifyAdminPayment,
} from "@/services/payments.service";
import type {
  AdminPaymentRecord,
  PaymentMethod,
  PaymentStatus,
} from "@/types/api";

export function PaymentsManager() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | PaymentStatus>("");
  const [methodFilter, setMethodFilter] = useState<"" | PaymentMethod>("");

  const [selectedPayment, setSelectedPayment] =
    useState<AdminPaymentRecord | null>(null);
  const [targetStatus, setTargetStatus] = useState<
    "PAID" | "FAILED" | "PARTIALLY_REFUNDED" | "REFUNDED"
  >("PAID");
  const [gatewayTxId, setGatewayTxId] = useState("");
  const [verificationNote, setVerificationNote] = useState("");
  const [autoConfirmOrder, setAutoConfirmOrder] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [syncFeedback, setSyncFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleQueryBkash = async (paymentId: string) => {
    setSyncingId(paymentId);
    setSyncFeedback(null);
    try {
      await queryBkashPaymentAdmin(paymentId);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-payments"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-orders"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-order"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "overview"] }),
        queryClient.invalidateQueries({ queryKey: ["analytics-overview"] }),
        queryClient.invalidateQueries({ queryKey: ["analytics-financial"] }),
      ]);
      setSyncFeedback({
        type: "success",
        text: "bKash gateway query completed and payment status refreshed.",
      });
    } catch (err) {
      setSyncFeedback({
        type: "error",
        text:
          err instanceof ApiClientError
            ? err.message
            : "Unable to query bKash gateway. Try again or use manual verify.",
      });
    } finally {
      setSyncingId(null);
    }
  };

  const paymentsQuery = useQuery({
    queryKey: ["admin-payments", page, search, statusFilter, methodFilter],
    queryFn: () =>
      fetchAdminPayments({
        page,
        limit: 20,
        search: search || undefined,
        status: statusFilter || undefined,
        method: methodFilter || undefined,
      }),
  });

  const payments = paymentsQuery.data?.items ?? [];
  const meta = paymentsQuery.data?.meta;

  const openVerifyModal = (
    payment: AdminPaymentRecord,
    defaultTarget:
      | "PAID"
      | "FAILED"
      | "PARTIALLY_REFUNDED"
      | "REFUNDED" = "PAID",
  ) => {
    setSelectedPayment(payment);
    setTargetStatus(
      payment.status === "REFUNDED" ? "REFUNDED" : defaultTarget,
    );
    setGatewayTxId(payment.gatewayTransactionId ?? "");
    setVerificationNote(payment.verificationNote ?? "");
    setAutoConfirmOrder(true);
    setModalError(null);
  };

  const handleSubmitVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPayment) return;
    setSubmitting(true);
    setModalError(null);

    try {
      await verifyAdminPayment(selectedPayment.id, {
        status: targetStatus,
        gatewayTransactionId: gatewayTxId.trim() || null,
        verificationNote: verificationNote.trim() || null,
        autoConfirmOrder: targetStatus === "PAID" ? autoConfirmOrder : false,
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-payments"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-orders"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-order"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "overview"] }),
        queryClient.invalidateQueries({ queryKey: ["analytics-overview"] }),
        queryClient.invalidateQueries({ queryKey: ["analytics-financial"] }),
        queryClient.invalidateQueries({ queryKey: ["analytics-growth"] }),
      ]);
      setSelectedPayment(null);
    } catch (err) {
      setModalError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to verify payment.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const applySearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Payments & Manual Verification
          </h1>
          <p className="text-sm text-muted-foreground">
            Verify bKash/Nagad TrxID submissions, review payment proofs, and audit COD settlements.
          </p>
        </div>

        <Button
          variant="outline"
          onClick={() =>
            queryClient.invalidateQueries({ queryKey: ["admin-payments"] })
          }
          disabled={paymentsQuery.isFetching}
        >
          <RefreshCw
            className={`h-4 w-4 ${paymentsQuery.isFetching ? "animate-spin" : ""}`}
          />
          <span>Refresh</span>
        </Button>
      </div>

      {syncFeedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium ${
            syncFeedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <span>{syncFeedback.text}</span>
          <button
            type="button"
            onClick={() => setSyncFeedback(null)}
            className="text-current underline opacity-80 hover:opacity-100 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <form
            onSubmit={applySearch}
            className="grid gap-3 md:grid-cols-4 lg:grid-cols-5"
          >
            <SearchInput
              containerClassName="md:col-span-2"
              value={searchInput}
              onChange={(val) => setSearchInput(val)}
              onClear={() => {
                setSearch("");
                setPage(1);
              }}
              placeholder="Search TrxID, order #, customer name or phone..."
            />

            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as "" | PaymentStatus);
                setPage(1);
              }}
            >
              <option value="">All payment statuses</option>
              <option value="PENDING">Pending Verify</option>
              <option value="UNPAID">Unpaid (COD)</option>
              <option value="PAID">Paid</option>
              <option value="FAILED">Failed</option>
              <option value="PARTIALLY_REFUNDED">Partial Refund</option>
              <option value="REFUNDED">Refunded</option>
            </Select>

            <Select
              value={methodFilter}
              onChange={(e) => {
                setMethodFilter(e.target.value as "" | PaymentMethod);
                setPage(1);
              }}
            >
              <option value="">All methods</option>
              <option value="BKASH">bKash</option>
              <option value="NAGAD">Nagad</option>
              <option value="COD">Cash on Delivery</option>
            </Select>

            <Button type="submit" variant="secondary">
              Search
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Payments Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-brand" />
            <span>Payment Ledger</span>
          </CardTitle>
          {meta && (
            <span className="text-xs text-muted-foreground">
              {meta.total} total records
            </span>
          )}
        </CardHeader>
        <CardContent>
          {paymentsQuery.isLoading ? (
            <TableRowsSkeleton rows={6} cols={7} />
          ) : paymentsQuery.isError ? (
            <TableErrorState
              message={
                paymentsQuery.error instanceof ApiClientError
                  ? paymentsQuery.error.message
                  : "Unable to load payment records."
              }
              onRetry={() => paymentsQuery.refetch()}
              retrying={paymentsQuery.isFetching}
            />
          ) : payments.length === 0 ? (
            <TableEmptyState
              icon={<CreditCard className="h-5 w-5" />}
              title={
                search || statusFilter || methodFilter
                  ? "No payment records match your filters"
                  : "No payment records yet"
              }
              description="Customer wallet transactions and COD settlement records appear here."
              hasFilters={Boolean(search || statusFilter || methodFilter)}
              onResetFilters={() => {
                setSearchInput("");
                setSearch("");
                setStatusFilter("");
                setMethodFilter("");
                setPage(1);
              }}
            />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Method & Ref</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Payment Status</TableHead>
                    <TableHead>Verified By</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Link
                            href={`/admin/orders/${payment.order.id}`}
                            className="font-mono text-xs font-semibold text-brand hover:underline"
                          >
                            {payment.order.orderNumber}
                          </Link>
                          <CopyButton value={payment.order.orderNumber} iconOnly />
                        </div>
                        <div className="mt-1">
                          <OrderStatusBadge status={payment.order.status} />
                        </div>
                      </TableCell>
                      <TableCell>
                        <p className="font-medium text-foreground">
                          {payment.order.customerName}
                        </p>
                        <div className="flex items-center gap-1">
                          <p className="text-xs text-muted-foreground">
                            {payment.order.customerPhone}
                          </p>
                          <CopyButton value={payment.order.customerPhone} iconOnly />
                        </div>
                      </TableCell>
                      <TableCell>
                        <p className="text-xs font-semibold text-foreground">
                          {formatPaymentMethod(payment.method)}
                        </p>
                        {payment.customerTransactionRef && (
                          <div className="flex items-center gap-1">
                            <p className="font-mono text-xs text-muted-foreground">
                              Ref: {payment.customerTransactionRef}
                            </p>
                            <CopyButton
                              value={payment.customerTransactionRef}
                              iconOnly
                            />
                          </div>
                        )}
                        {payment.screenshotUrl &&
                          /^https?:\/\//i.test(payment.screenshotUrl) && (
                          <a
                            href={payment.screenshotUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-brand hover:underline"
                          >
                            <span>Proof image</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </TableCell>
                      <TableCell className="font-semibold">
                        {formatBdt(payment.amount)}
                      </TableCell>
                      <TableCell>
                        <PaymentStatusBadge status={payment.status} />
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {payment.verifiedBy ? (
                          <div>
                            <p className="font-medium text-foreground">
                              {payment.verifiedBy.name}
                            </p>
                            {payment.verifiedAt && (
                              <p>{formatDateTime(payment.verifiedAt)}</p>
                            )}
                          </div>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1.5">
                          {payment.method === "BKASH" &&
                            payment.customerTransactionRef &&
                            payment.status !== "PAID" &&
                            payment.status !== "REFUNDED" && (
                              <Button
                                size="sm"
                                variant="secondary"
                                disabled={syncingId === payment.id}
                                onClick={() => void handleQueryBkash(payment.id)}
                                title="Verify with bKash live API"
                              >
                                <RefreshCw
                                  className={`h-3.5 w-3.5 ${
                                    syncingId === payment.id ? "animate-spin" : ""
                                  }`}
                                />
                                <span>Sync</span>
                              </Button>
                            )}
                          {payment.status !== "REFUNDED" && (
                            <Button
                              size="sm"
                              variant={
                                payment.status === "PENDING"
                                  ? "default"
                                  : "outline"
                              }
                              onClick={() => openVerifyModal(payment, "PAID")}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>
                                {payment.status === "PAID"
                                  ? "Edit"
                                  : "Verify"}
                              </span>
                            </Button>
                          )}
                          {payment.status === "PENDING" && (
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => openVerifyModal(payment, "FAILED")}
                              aria-label="Reject payment"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {meta && meta.totalPages > 1 && (
                <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
                  <p className="text-xs text-muted-foreground">
                    Page {meta.page} of {meta.totalPages}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={meta.page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Prev
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={meta.page >= meta.totalPages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Verification Dialog */}
      <Dialog
        open={Boolean(selectedPayment)}
        onClose={() => setSelectedPayment(null)}
        title={`Verify Payment · ${selectedPayment?.order.orderNumber ?? ""}`}
        description="Confirm or reject this payment settlement and record gateway verification notes."
      >
        {selectedPayment && (
          <form onSubmit={handleSubmitVerification} className="space-y-4">
            <div className="rounded-xl bg-surface-muted/70 p-3 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Method</span>
                <span className="font-semibold">
                  {formatPaymentMethod(selectedPayment.method)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Amount</span>
                <span className="font-semibold">
                  {formatBdt(selectedPayment.amount)}
                </span>
              </div>
              {selectedPayment.customerTransactionRef && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Customer TrxID</span>
                  <span className="font-mono font-semibold">
                    {selectedPayment.customerTransactionRef}
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="verifyStatus">Set Payment Status</Label>
              <Select
                id="verifyStatus"
                value={targetStatus}
                onChange={(e) =>
                  setTargetStatus(
                    e.target.value as
                      | "PAID"
                      | "FAILED"
                      | "PARTIALLY_REFUNDED"
                      | "REFUNDED",
                  )
                }
              >
                <option value="PAID">PAID (Verified)</option>
                <option value="FAILED">FAILED (Invalid / Not Received)</option>
                <option value="PARTIALLY_REFUNDED">
                  PARTIALLY_REFUNDED (Admin Only)
                </option>
                <option value="REFUNDED">REFUNDED (Admin Only)</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="gwTxId">Gateway / Statement Reference</Label>
              <Input
                id="gwTxId"
                value={gatewayTxId}
                onChange={(e) => setGatewayTxId(e.target.value)}
                placeholder="Merchant app settlement ID"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="verifNote">Verification Note</Label>
              <RichTextEditor
                id="verifNote"
                compact
                outputFormat="text"
                value={verificationNote}
                onChange={setVerificationNote}
                placeholder="Verified sender phone & amount in merchant wallet"
              />
            </div>

            {targetStatus === "PAID" &&
              selectedPayment.order.status === "PENDING" && (
                <label className="flex items-center gap-2 text-xs text-foreground">
                  <input
                    type="checkbox"
                    checked={autoConfirmOrder}
                    onChange={(e) => setAutoConfirmOrder(e.target.checked)}
                    className="rounded border-border"
                  />
                  <span>Auto-confirm the linked PENDING order</span>
                </label>
              )}

            {modalError && (
              <p className="text-xs font-medium text-red-600">{modalError}</p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelectedPayment(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Saving..." : "Save Verification"}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
