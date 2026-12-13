"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Ban,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { TableEmptyState, TableErrorState } from "@/components/shared/data-state";
import { SearchInput } from "@/components/shared/search-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { ApiClientError } from "@/lib/api-client";
import { formatDateTime } from "@/features/orders/order-badges";
import {
  deleteBlockedPhone,
  fetchBlockedPhones,
  upsertBlockedPhone,
} from "@/services/risk.service";
import type { PhoneBlockMode } from "@/types/api";

export function RiskManager() {
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [modeFilter, setModeFilter] = useState<"" | PhoneBlockMode>("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const [phoneInput, setPhoneInput] = useState("");
  const [modeInput, setModeInput] = useState<PhoneBlockMode>("ADVANCE_ONLY");
  const [reasonInput, setReasonInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteRule, setConfirmDeleteRule] = useState<{
    id: string;
    phone: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const listQuery = useQuery({
    queryKey: ["blocked-phones", { page, mode: modeFilter, search }],
    queryFn: () =>
      fetchBlockedPhones({
        page,
        limit: 20,
        mode: modeFilter || undefined,
        search: search || undefined,
      }),
  });

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await upsertBlockedPhone({
        phone: phoneInput.trim(),
        mode: modeInput,
        reason: reasonInput.trim(),
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["blocked-phones"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-orders"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-order"] }),
      ]);
      setPhoneInput("");
      setReasonInput("");
      setFeedback({
        type: "success",
        text: "Phone risk rule applied and checkout protection active.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof ApiClientError
            ? err.message
            : "Unable to save blocked phone rule.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, phone: string) => {
    setDeletingId(id);
    setFeedback(null);
    try {
      await deleteBlockedPhone(id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["blocked-phones"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-orders"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-order"] }),
      ]);
      setConfirmDeleteRule(null);
      setFeedback({
        type: "success",
        text: `Removed ${phone} from blocklist.`,
      });
    } catch (err) {
      setConfirmDeleteRule(null);
      setFeedback({
        type: "error",
        text:
          err instanceof ApiClientError
            ? err.message
            : "Unable to remove phone rule.",
      });
    } finally {
      setDeletingId(null);
    }
  };

  const items = listQuery.data?.items ?? [];
  const meta = listQuery.data?.meta;

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            COD Risk & Phone Blacklist
          </h1>
          <p className="text-sm text-muted-foreground">
            Prevent fake COD returns by requiring advance payment or blocking abusive numbers at checkout.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => listQuery.refetch()}
          disabled={listQuery.isFetching}
        >
          <RefreshCw
            className={`h-4 w-4 ${listQuery.isFetching ? "animate-spin" : ""}`}
          />
          <span>Refresh</span>
        </Button>
      </div>

      {/* Add / Update Rule */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldAlert className="h-4 w-4 text-brand" />
            <span>Add or Update Phone Restriction</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveRule} className="grid gap-4 md:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="riskPhone">Mobile Number (BD)</Label>
              <Input
                id="riskPhone"
                required
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="01XXXXXXXXX"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="riskMode">Restriction Mode</Label>
              <Select
                id="riskMode"
                value={modeInput}
                onChange={(e) =>
                  setModeInput(e.target.value as PhoneBlockMode)
                }
              >
                <option value="ADVANCE_ONLY">
                  Disable COD (Advance Payment Required)
                </option>
                <option value="BLOCKED">Block All Checkout Orders</option>
              </Select>
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="riskReason">Reason / Incident Note</Label>
              <div className="flex gap-2">
                <Input
                  id="riskReason"
                  required
                  value={reasonInput}
                  onChange={(e) => setReasonInput(e.target.value)}
                  placeholder="e.g. Refused parcel twice via Steadfast"
                />
                <Button type="submit" loading={saving} loadingText="Saving...">
                  <Plus className="h-4 w-4" />
                  <span>Apply Rule</span>
                </Button>
              </div>
            </div>
          </form>

          {feedback && (
            <p
              className={
                feedback.type === "success"
                  ? "mt-3 text-sm font-medium text-emerald-700"
                  : "mt-3 text-sm font-medium text-red-600"
              }
            >
              {feedback.text}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Filter & List */}
      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-base">
              Active Restrictions ({meta?.total ?? 0})
            </CardTitle>
            <div className="flex flex-wrap gap-2">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSearch(searchInput.trim());
                  setPage(1);
                }}
                className="w-full sm:w-60"
              >
                <SearchInput
                  value={searchInput}
                  onChange={(val) => setSearchInput(val)}
                  onClear={() => {
                    setSearch("");
                    setPage(1);
                  }}
                  placeholder="Search phone or reason..."
                />
              </form>
              <Select
                value={modeFilter}
                onChange={(e) => {
                  setModeFilter(e.target.value as "" | PhoneBlockMode);
                  setPage(1);
                }}
              >
                <option value="">All modes</option>
                <option value="ADVANCE_ONLY">Advance Only</option>
                <option value="BLOCKED">Blocked</option>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {listQuery.isLoading ? (
            <TableRowsSkeleton rows={4} cols={6} />
          ) : listQuery.isError ? (
            <TableErrorState
              message={
                listQuery.error instanceof ApiClientError
                  ? listQuery.error.message
                  : "Unable to load phone restrictions."
              }
              onRetry={() => listQuery.refetch()}
              retrying={listQuery.isFetching}
            />
          ) : items.length === 0 ? (
            <TableEmptyState
              icon={<Ban className="h-5 w-5" />}
              title="No phone restrictions active"
              description="Add problematic numbers above or directly from any Order Detail screen."
              hasFilters={Boolean(search || modeFilter)}
              onResetFilters={() => {
                setSearchInput("");
                setSearch("");
                setModeFilter("");
                setPage(1);
              }}
            />
          ) : (
            <>
              <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Phone</TableHead>
                  <TableHead>Policy</TableHead>
                  <TableHead>Order History</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Added</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-mono text-xs font-semibold text-foreground">
                      {item.phone}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          item.mode === "BLOCKED" ? "danger" : "warning"
                        }
                      >
                        {item.mode === "BLOCKED"
                          ? "Checkout Blocked"
                          : "Advance Pay Only"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {item.orderStats
                        ? `${item.orderStats.totalOrders} orders · ${item.orderStats.returnedCount} returned (${item.orderStats.returnRatePercent}%)`
                        : "—"}
                    </TableCell>
                    <TableCell className="max-w-xs text-xs text-foreground">
                      {item.reason}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      <div>{formatDateTime(item.createdAt)}</div>
                      {item.blockedBy && (
                        <div className="text-[11px]">by {item.blockedBy.name}</div>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={deletingId === item.id}
                        onClick={() =>
                          setConfirmDeleteRule({
                            id: item.id,
                            phone: item.phone,
                          })
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5 text-red-600" />
                        <span>Remove</span>
                      </Button>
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

      <ConfirmDialog
        open={Boolean(confirmDeleteRule)}
        onClose={() => {
          if (!deletingId) setConfirmDeleteRule(null);
        }}
        onConfirm={() => {
          if (confirmDeleteRule) {
            void handleDelete(confirmDeleteRule.id, confirmDeleteRule.phone);
          }
        }}
        loading={Boolean(deletingId)}
        title="Remove Phone Risk Rule"
        description={
          confirmDeleteRule
            ? `Remove COD / checkout restriction for ${confirmDeleteRule.phone}?`
            : ""
        }
        confirmLabel="Remove Rule"
      />
    </div>
  );
}
