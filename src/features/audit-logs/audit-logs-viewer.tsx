"use client";

import { useQuery } from "@tanstack/react-query";
import { History, RefreshCw, Shield } from "lucide-react";
import { useState } from "react";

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
import { formatDateTime } from "@/features/orders/order-badges";
import { fetchAuditLogs } from "@/services/audit-logs.service";

export function AuditLogsViewer() {
  const [page, setPage] = useState(1);
  const [entityType, setEntityType] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const logsQuery = useQuery({
    queryKey: ["audit-logs", { page, entityType, search }],
    queryFn: () =>
      fetchAuditLogs({
        page,
        limit: 25,
        entityType: entityType || undefined,
        search: search || undefined,
      }),
  });

  const logs = logsQuery.data?.items ?? [];
  const meta = logsQuery.data?.meta;

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Staff Activity & Audit Logs
          </h1>
          <p className="text-sm text-muted-foreground">
            Track every order update, manual order entry, payment verification, stock adjustment, and risk change across your team.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => logsQuery.refetch()}
          disabled={logsQuery.isFetching}
        >
          <RefreshCw
            className={`h-4 w-4 ${logsQuery.isFetching ? "animate-spin" : ""}`}
          />
          <span>Refresh</span>
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <Shield className="h-4 w-4 text-brand" />
              <span>Audit Trail ({meta?.total ?? 0})</span>
            </CardTitle>

            <div className="flex flex-wrap gap-2">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSearch(searchInput.trim());
                  setPage(1);
                }}
                className="w-full sm:w-64"
              >
                <SearchInput
                  value={searchInput}
                  onChange={(val) => setSearchInput(val)}
                  onClear={() => {
                    setSearch("");
                    setPage(1);
                  }}
                  placeholder="Search staff email, order #, action..."
                />
              </form>

              <Select
                value={entityType}
                onChange={(e) => {
                  setEntityType(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All modules</option>
                <option value="Order">Orders</option>
                <option value="Payment">Payments</option>
                <option value="Inventory">Inventory</option>
                <option value="BlockedPhone">COD Risk / Blacklist</option>
                <option value="ProductReview">Reviews</option>
                <option value="ProductBundle">Bundles</option>
                <option value="FlashSale">Flash Sales</option>
                <option value="ProductView">Product View Marketing</option>
                <option value="CheckoutSession">Abandoned Checkouts</option>
                <option value="Cart">Abandoned Carts</option>
                <option value="Expense">Expenses</option>
                <option value="User">Users & Staff</option>
                <option value="StoreSetting">Store Settings</option>
              </Select>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {logsQuery.isLoading ? (
            <TableRowsSkeleton rows={5} cols={5} />
          ) : logsQuery.isError ? (
            <TableErrorState
              message="Unable to load audit logs (Admin permission required)."
              onRetry={() => logsQuery.refetch()}
              retrying={logsQuery.isFetching}
            />
          ) : logs.length === 0 ? (
            <TableEmptyState
              icon={<History className="h-5 w-5" />}
              title="No audit logs matching filter"
              description="Staff updates across orders, payments, expenses, and settings appear here automatically."
              hasFilters={Boolean(search || entityType)}
              onResetFilters={() => {
                setSearchInput("");
                setSearch("");
                setEntityType("");
                setPage(1);
              }}
            />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Time</TableHead>
                    <TableHead>Staff Actor</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Module</TableHead>
                    <TableHead>Summary</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                        {formatDateTime(log.createdAt)}
                      </TableCell>
                      <TableCell className="text-xs">
                        <p className="font-medium text-foreground">
                          {log.actor?.name ?? log.actorEmail ?? "System"}
                        </p>
                        {log.actorRole && (
                          <Badge variant="neutral" className="mt-0.5 text-[10px]">
                            {log.actorRole}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="default" className="font-mono text-[10px]">
                          {log.action}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {log.entityType}
                      </TableCell>
                      <TableCell className="max-w-md text-xs text-foreground">
                        {log.summary}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {meta && meta.totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
                  <span>
                    Page {meta.page} of {meta.totalPages}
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
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
