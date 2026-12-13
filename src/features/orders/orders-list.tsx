"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Plus,
  RefreshCw,
  ShoppingBag,
  X,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

import { CopyButton } from "@/components/shared/copy-button";
import { TableEmptyState, TableErrorState } from "@/components/shared/data-state";
import { SearchInput } from "@/components/shared/search-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { ApiClientError } from "@/lib/api-client";
import { formatBdt } from "@/lib/utils";
import { ManualOrderDialog } from "./manual-order-dialog";
import {
  bulkUpdateAdminOrderStatus,
  downloadAdminOrdersCsv,
  fetchAdminOrders,
} from "@/services/orders.service";
import type {
  DeliveryZone,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from "@/types/api";
import {
  CustomerRiskBadge,
  formatDateTime,
  formatPaymentMethod,
  OrderStatusBadge,
  PaymentStatusBadge,
} from "./order-badges";

export function OrdersList() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | OrderStatus>("");
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<
    "" | PaymentStatus
  >("");
  const [paymentMethodFilter, setPaymentMethodFilter] = useState<
    "" | PaymentMethod
  >("");
  const [zoneFilter, setZoneFilter] = useState<"" | DeliveryZone>("");
  const [exportingCsv, setExportingCsv] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [manualOrderOpen, setManualOrderOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const isMounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const [bulkFeedback, setBulkFeedback] = useState<{
    type: "success" | "warning" | "error";
    text: string;
  } | null>(null);

  const handleExportCsv = async () => {
    setExportingCsv(true);
    setExportError(null);
    try {
      await downloadAdminOrdersCsv({
        search: search || undefined,
        status: statusFilter || undefined,
        paymentStatus: paymentStatusFilter || undefined,
        paymentMethod: paymentMethodFilter || undefined,
        deliveryZone: zoneFilter || undefined,
      });
    } catch (err) {
      setExportError(
        err instanceof ApiClientError ? err.message : "Failed to export CSV.",
      );
    } finally {
      setExportingCsv(false);
    }
  };

  const ordersQuery = useQuery({
    queryKey: [
      "admin-orders",
      page,
      search,
      statusFilter,
      paymentStatusFilter,
      paymentMethodFilter,
      zoneFilter,
    ],
    queryFn: () =>
      fetchAdminOrders({
        page,
        limit: 20,
        search: search || undefined,
        status: statusFilter || undefined,
        paymentStatus: paymentStatusFilter || undefined,
        paymentMethod: paymentMethodFilter || undefined,
        deliveryZone: zoneFilter || undefined,
      }),
  });

  const orders = useMemo(
    () => ordersQuery.data?.items ?? [],
    [ordersQuery.data?.items],
  );
  const meta = ordersQuery.data?.meta;

  const visibleSelectedIds = useMemo(
    () =>
      selectedIds.filter((id) => orders.some((order) => order.id === id)),
    [selectedIds, orders],
  );

  const allPageSelected =
    orders.length > 0 && visibleSelectedIds.length === orders.length;

  const toggleAllOnPage = () => {
    if (allPageSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(orders.map((order) => order.id));
    }
  };

  const toggleOrderSelection = (orderId: string) => {
    setSelectedIds((prev) =>
      prev.includes(orderId)
        ? prev.filter((id) => id !== orderId)
        : [...prev, orderId],
    );
  };

  const bulkStatusMutation = useMutation({
    mutationFn: bulkUpdateAdminOrderStatus,
    onSuccess: async (result, variables) => {
      setSelectedIds([]);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-orders"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-order"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-payments"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "overview"] }),
        queryClient.invalidateQueries({ queryKey: ["analytics-overview"] }),
        queryClient.invalidateQueries({ queryKey: ["analytics-financial"] }),
      ]);
      if (result.failed.length === 0) {
        setBulkFeedback({
          type: "success",
          text: `Updated ${result.updatedCount} order(s) to ${variables.status}.`,
        });
      } else {
        setBulkFeedback({
          type: result.updatedCount > 0 ? "warning" : "error",
          text: `Updated ${result.updatedCount} order(s). ${result.failed.length} skipped (${result.failed[0].reason}).`,
        });
      }
    },
    onError: (err) => {
      setBulkFeedback({
        type: "error",
        text:
          err instanceof ApiClientError
            ? err.message
            : "Bulk order status update failed.",
      });
    },
  });

  const applySearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const hasFilters = Boolean(
    search ||
      statusFilter ||
      paymentStatusFilter ||
      paymentMethodFilter ||
      zoneFilter,
  );

  const resetFilters = () => {
    setSearchInput("");
    setSearch("");
    setStatusFilter("");
    setPaymentStatusFilter("");
    setPaymentMethodFilter("");
    setZoneFilter("");
    setPage(1);
  };

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Orders Management
          </h1>
          <p className="text-sm text-muted-foreground">
            Track customer orders, verify COD/bKash/Nagad settlements, and move shipments through fulfillment.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setManualOrderOpen(true)}>
            <Plus className="h-4 w-4" />
            <span>New Phone / FB Order</span>
          </Button>
          <Button
            variant="outline"
            onClick={handleExportCsv}
            loading={exportingCsv}
            loadingText="Exporting..."
          >
            <Download className="h-4 w-4" />
            <span>Export CSV</span>
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              queryClient.invalidateQueries({ queryKey: ["admin-orders"] })
            }
            disabled={ordersQuery.isFetching}
          >
            <RefreshCw
              className={`h-4 w-4 ${ordersQuery.isFetching ? "animate-spin" : ""}`}
            />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {exportError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {exportError}
        </div>
      )}

      {bulkFeedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            bulkFeedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : bulkFeedback.type === "warning"
                ? "border-amber-200 bg-amber-50 text-amber-800"
                : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {bulkFeedback.text}
          </span>
          <button
            type="button"
            onClick={() => setBulkFeedback(null)}
            className="text-xs font-medium underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filters */}
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            Filter Orders
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={applySearch}
            className="grid gap-3 md:grid-cols-2 lg:grid-cols-6"
          >
            <SearchInput
              containerClassName="lg:col-span-2"
              value={searchInput}
              onChange={(val) => setSearchInput(val)}
              onClear={() => {
                setSearch("");
                setPage(1);
              }}
              placeholder="Search order #, name, phone or email..."
            />

            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as "" | OrderStatus);
                setPage(1);
              }}
            >
              <option value="">All order statuses</option>
              <option value="PENDING">Pending</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="PROCESSING">Processing</option>
              <option value="PACKED">Packed</option>
              <option value="SHIPPED">Shipped</option>
              <option value="DELIVERED">Delivered</option>
              <option value="RETURN_REQUESTED">Return Requested</option>
              <option value="RETURNED">Returned</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="REFUNDED">Refunded</option>
            </Select>

            <Select
              value={paymentStatusFilter}
              onChange={(e) => {
                setPaymentStatusFilter(e.target.value as "" | PaymentStatus);
                setPage(1);
              }}
            >
              <option value="">All payment statuses</option>
              <option value="PENDING">Pending Verify</option>
              <option value="UNPAID">Unpaid</option>
              <option value="PAID">Paid</option>
              <option value="FAILED">Failed</option>
              <option value="REFUNDED">Refunded</option>
            </Select>

            <Select
              value={paymentMethodFilter}
              onChange={(e) => {
                setPaymentMethodFilter(e.target.value as "" | PaymentMethod);
                setPage(1);
              }}
            >
              <option value="">All methods</option>
              <option value="COD">Cash on Delivery</option>
              <option value="BKASH">bKash</option>
              <option value="NAGAD">Nagad</option>
            </Select>

            <div className="flex gap-2">
              <Select
                value={zoneFilter}
                onChange={(e) => {
                  setZoneFilter(e.target.value as "" | DeliveryZone);
                  setPage(1);
                }}
                className="flex-1"
              >
                <option value="">All zones</option>
                <option value="INSIDE_DHAKA">Inside Dhaka</option>
                <option value="OUTSIDE_DHAKA">Outside Dhaka</option>
              </Select>
              <Button type="submit" variant="secondary">
                Go
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Orders Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-brand" />
            <span>Orders Queue</span>
          </CardTitle>
          {meta && (
            <span className="text-xs text-muted-foreground">
              Total {meta.total} orders
            </span>
          )}
        </CardHeader>
        <CardContent>
          {ordersQuery.isLoading ? (
            <TableRowsSkeleton rows={6} cols={8} />
          ) : ordersQuery.isError ? (
            <TableErrorState
              message={
                ordersQuery.error instanceof ApiClientError
                  ? ordersQuery.error.message
                  : "Unable to load orders queue."
              }
              onRetry={() => ordersQuery.refetch()}
              retrying={ordersQuery.isFetching}
            />
          ) : orders.length === 0 ? (
            <TableEmptyState
              icon={<ShoppingBag className="h-5 w-5" />}
              title={
                hasFilters
                  ? "No orders match your current filters"
                  : "No orders placed yet"
              }
              description={
                hasFilters
                  ? "Try clearing one or more filters to view all customer orders."
                  : "Customer orders placed through checkout or manually added orders will appear here."
              }
              hasFilters={hasFilters}
              onResetFilters={resetFilters}
            />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <input
                        type="checkbox"
                        checked={allPageSelected}
                        onChange={toggleAllOnPage}
                        aria-label="Select all orders on page"
                        className="h-4 w-4 cursor-pointer accent-brand"
                      />
                    </TableHead>
                    <TableHead>Order #</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Zone</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Order Status</TableHead>
                    <TableHead>Placed</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.map((order) => (
                    <TableRow
                      key={order.id}
                      data-selected={visibleSelectedIds.includes(order.id)}
                      className={
                        visibleSelectedIds.includes(order.id)
                          ? "bg-brand-soft/35"
                          : undefined
                      }
                    >
                      <TableCell>
                        <input
                          type="checkbox"
                          checked={visibleSelectedIds.includes(order.id)}
                          onChange={() => toggleOrderSelection(order.id)}
                          aria-label={`Select order ${order.orderNumber}`}
                          className="h-4 w-4 cursor-pointer accent-brand"
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Link
                            href={`/admin/orders/${order.id}`}
                            className="font-mono text-xs font-semibold text-brand hover:underline"
                          >
                            {order.orderNumber}
                          </Link>
                          <CopyButton value={order.orderNumber} iconOnly />
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          {order.items.length} item(s)
                        </p>
                      </TableCell>
                      <TableCell>
                        <p className="font-medium text-foreground">
                          {order.customerName}
                        </p>
                        <div className="flex items-center gap-1">
                          <p className="text-xs text-muted-foreground">
                            {order.customerPhone}
                          </p>
                          <CopyButton value={order.customerPhone} iconOnly />
                        </div>
                        <div className="mt-1">
                          <CustomerRiskBadge risk={order.customerRisk} />
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="neutral">
                          {order.deliveryZone === "INSIDE_DHAKA"
                            ? "Inside Dhaka"
                            : "Outside Dhaka"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {order.payment ? (
                          <div className="space-y-1">
                            <p className="text-xs font-medium text-foreground">
                              {formatPaymentMethod(order.payment.method)}
                            </p>
                            <PaymentStatusBadge status={order.payment.status} />
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="font-semibold">
                        {formatBdt(order.totalAmount)}
                      </TableCell>
                      <TableCell>
                        <OrderStatusBadge status={order.status} />
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDateTime(order.createdAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Link href={`/admin/orders/${order.id}`}>
                          <Button size="sm" variant="outline">
                            <Eye className="h-3.5 w-3.5" />
                            <span>Manage</span>
                          </Button>
                        </Link>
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

      <ManualOrderDialog
        open={manualOrderOpen}
        onClose={() => setManualOrderOpen(false)}
      />

      {visibleSelectedIds.length > 0 &&
        isMounted &&
        createPortal(
          <div className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-4 lg:pl-[272px] print:hidden">
            <div className="animate-modal-pop pointer-events-auto flex w-full max-w-2xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-950/95 px-4 py-3 text-white shadow-2xl backdrop-blur-md">
              <div className="flex items-center gap-2.5">
                <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-brand px-2 font-mono text-xs font-bold text-white">
                  {visibleSelectedIds.length}
                </span>
                <span className="text-xs font-medium text-zinc-200">
                  selected order{visibleSelectedIds.length > 1 ? "s" : ""}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { status: "CONFIRMED", label: "Confirm" },
                    { status: "PROCESSING", label: "Processing" },
                    { status: "PACKED", label: "Packed" },
                    { status: "SHIPPED", label: "Shipped" },
                  ] as const
                ).map((action) => (
                  <Button
                    key={action.status}
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={bulkStatusMutation.isPending}
                    onClick={() =>
                      bulkStatusMutation.mutate({
                        orderIds: visibleSelectedIds,
                        status: action.status,
                      })
                    }
                    className="h-8 border-zinc-700 bg-zinc-800/90 text-xs text-white hover:bg-brand hover:text-white"
                  >
                    {action.label}
                  </Button>
                ))}
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  aria-label="Clear selection"
                  className="ml-1 inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
