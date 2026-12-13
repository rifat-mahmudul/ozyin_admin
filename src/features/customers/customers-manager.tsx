"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  MessageCircle,
  Plus,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { CopyButton } from "@/components/shared/copy-button";
import { TableEmptyState, TableErrorState } from "@/components/shared/data-state";
import { SearchInput } from "@/components/shared/search-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton, TableRowsSkeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  formatDateTime,
  OrderStatusBadge,
} from "@/features/orders/order-badges";
import { ApiClientError } from "@/lib/api-client";
import { formatBdt } from "@/lib/utils";
import {
  createStaffMember,
  downloadCustomerSegmentsCsv,
  fetchAdminUserDetail,
  fetchAdminUsers,
  fetchCustomerSegments,
  updateAdminUserRole,
  updateAdminUserStatus,
} from "@/services/users.service";
import type {
  CustomerSegmentKey,
  UserRole,
  UserStatus,
} from "@/types/api";

const STATUS_VARIANT: Record<
  UserStatus,
  "default" | "neutral" | "success" | "warning" | "danger"
> = {
  ACTIVE: "success",
  PENDING_VERIFICATION: "warning",
  INACTIVE: "neutral",
  BLOCKED: "danger",
};

const ROLE_VARIANT: Record<UserRole, "default" | "neutral" | "warning"> = {
  ADMIN: "default",
  MODERATOR: "warning",
  USER: "neutral",
};

export function CustomersManager() {
  const searchParams = useSearchParams();
  const initialSearch = searchParams.get("search") ?? "";
  return <CustomersManagerContent key={initialSearch} initialSearch={initialSearch} />;
}

function CustomersManagerContent({ initialSearch }: { initialSearch: string }) {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [search, setSearch] = useState(initialSearch);
  const [roleFilter, setRoleFilter] = useState<"" | UserRole>("");
  const [statusFilter, setStatusFilter] = useState<"" | UserStatus>("");

  const [inspectUserId, setInspectUserId] = useState<string | null>(null);
  const [createStaffOpen, setCreateStaffOpen] = useState(false);

  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffPhone, setStaffPhone] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [staffRole, setStaffRole] = useState<"MODERATOR" | "ADMIN">(
    "MODERATOR",
  );
  const [staffError, setStaffError] = useState<string | null>(null);
  const [creatingStaff, setCreatingStaff] = useState(false);

  const [actionError, setActionError] = useState<string | null>(null);
  const [mutatingUser, setMutatingUser] = useState(false);

  const [activeTab, setActiveTab] = useState<"DIRECTORY" | "SEGMENTS">(
    "DIRECTORY",
  );
  const [segmentFilter, setSegmentFilter] = useState<
    "ALL" | CustomerSegmentKey
  >("ALL");
  const [segPage, setSegPage] = useState(1);
  const [segSearchInput, setSegSearchInput] = useState("");
  const [segSearch, setSegSearch] = useState("");
  const [exportingCsv, setExportingCsv] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const segmentsQuery = useQuery({
    queryKey: ["customer-segments", segmentFilter, segPage, segSearch],
    queryFn: () =>
      fetchCustomerSegments({
        segment: segmentFilter,
        page: segPage,
        limit: 20,
        search: segSearch || undefined,
      }),
    enabled: activeTab === "SEGMENTS",
  });

  const handleExportCsv = async () => {
    setExportingCsv(true);
    setExportError(null);
    try {
      await downloadCustomerSegmentsCsv({
        segment: segmentFilter,
        search: segSearch || undefined,
      });
    } catch (err) {
      setExportError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to export customer CSV.",
      );
    } finally {
      setExportingCsv(false);
    }
  };

  const closeCreateStaffDialog = () => {
    setCreateStaffOpen(false);
    setStaffName("");
    setStaffEmail("");
    setStaffPhone("");
    setStaffPassword("");
    setStaffRole("MODERATOR");
    setStaffError(null);
  };

  const usersQuery = useQuery({
    queryKey: ["admin-users", page, search, roleFilter, statusFilter],
    queryFn: () =>
      fetchAdminUsers({
        page,
        limit: 20,
        search: search || undefined,
        role: roleFilter || undefined,
        status: statusFilter || undefined,
      }),
  });

  const detailQuery = useQuery({
    queryKey: ["admin-user-detail", inspectUserId],
    queryFn: () => fetchAdminUserDetail(inspectUserId!),
    enabled: Boolean(inspectUserId),
  });

  const users = usersQuery.data?.items ?? [];
  const meta = usersQuery.data?.meta;
  const inspectedUser = detailQuery.data;

  const applySearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const refreshUsers = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin-users"] }),
      queryClient.invalidateQueries({
        queryKey: ["admin-user-detail", inspectUserId],
      }),
      queryClient.invalidateQueries({ queryKey: ["analytics-overview"] }),
    ]);
  };

  const [confirmAccessChange, setConfirmAccessChange] = useState<
    | { type: "STATUS"; userId: string; value: "ACTIVE" | "INACTIVE" | "BLOCKED"; userName: string }
    | { type: "ROLE"; userId: string; value: UserRole; userName: string }
    | null
  >(null);

  const handleStatusChange = async (
    userId: string,
    status: "ACTIVE" | "INACTIVE" | "BLOCKED",
  ) => {
    setMutatingUser(true);
    setActionError(null);
    try {
      await updateAdminUserStatus(userId, status);
      await refreshUsers();
    } catch (err) {
      setActionError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to update account status.",
      );
    } finally {
      setMutatingUser(false);
    }
  };

  const handleRoleChange = async (userId: string, role: UserRole) => {
    setMutatingUser(true);
    setActionError(null);
    try {
      await updateAdminUserRole(userId, role);
      await refreshUsers();
    } catch (err) {
      setActionError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to update account role.",
      );
    } finally {
      setMutatingUser(false);
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingStaff(true);
    setStaffError(null);
    try {
      await createStaffMember({
        name: staffName.trim(),
        email: staffEmail.trim(),
        phone: staffPhone.trim(),
        password: staffPassword,
        role: staffRole,
      });
      setStaffName("");
      setStaffEmail("");
      setStaffPhone("");
      setStaffPassword("");
      setCreateStaffOpen(false);
      await refreshUsers();
    } catch (err) {
      setStaffError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to create staff member.",
      );
    } finally {
      setCreatingStaff(false);
    }
  };

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Customers & Staff Access
          </h1>
          <p className="text-sm text-muted-foreground">
            Inspect buyer purchase history, segment VIP/At-Risk audiences for marketing, and manage staff roles.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-border bg-surface p-1">
            <Button
              size="sm"
              variant={activeTab === "DIRECTORY" ? "default" : "ghost"}
              onClick={() => setActiveTab("DIRECTORY")}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Directory &amp; Staff</span>
            </Button>
            <Button
              size="sm"
              variant={activeTab === "SEGMENTS" ? "default" : "ghost"}
              onClick={() => setActiveTab("SEGMENTS")}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>RFM Segments &amp; Export</span>
            </Button>
          </div>
          <Button
            onClick={() => {
              setStaffError(null);
              setCreateStaffOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            <span>Add Staff Account</span>
          </Button>
        </div>
      </div>

      {activeTab === "SEGMENTS" ? (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {(
              [
                {
                  key: "ALL",
                  label: "All Active Buyers",
                  count: segmentsQuery.data?.summary.ALL ?? 0,
                  hint: "Total repeat/once buyers",
                },
                {
                  key: "VIP",
                  label: "VIP High-LTV",
                  count: segmentsQuery.data?.summary.VIP ?? 0,
                  hint: "৳10,000+ or 4+ orders",
                },
                {
                  key: "LOYAL",
                  label: "Loyal Repeat",
                  count: segmentsQuery.data?.summary.LOYAL ?? 0,
                  hint: "2–3 recent orders",
                },
                {
                  key: "NEW",
                  label: "Recent First-Time",
                  count: segmentsQuery.data?.summary.NEW ?? 0,
                  hint: "Great for 2nd-order upsell",
                },
                {
                  key: "AT_RISK",
                  label: "At-Risk / Dormant",
                  count: segmentsQuery.data?.summary.AT_RISK ?? 0,
                  hint: "45+ days since last order",
                },
              ] as const
            ).map((seg) => (
              <button
                key={seg.key}
                type="button"
                onClick={() => {
                  setSegmentFilter(seg.key);
                  setSegPage(1);
                }}
                className={`rounded-xl border p-3.5 text-left transition-all ${
                  segmentFilter === seg.key
                    ? "border-brand bg-brand/5 shadow-sm"
                    : "border-border bg-surface hover:border-brand/40"
                }`}
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {seg.label}
                </p>
                <p className="mt-1 font-mono text-2xl font-bold text-foreground">
                  {segmentsQuery.isLoading ? (
                    <Skeleton className="h-7 w-12" />
                  ) : (
                    seg.count
                  )}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {seg.hint}
                </p>
              </button>
            ))}
          </div>

          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSegSearch(segSearchInput.trim());
                  setSegPage(1);
                }}
                className="w-full max-w-sm"
              >
                <SearchInput
                  value={segSearchInput}
                  onChange={(val) => setSegSearchInput(val)}
                  onClear={() => {
                    setSegSearch("");
                    setSegPage(1);
                  }}
                  placeholder="Search segmented buyer..."
                />
              </form>
              <Button
                variant="outline"
                disabled={exportingCsv}
                onClick={handleExportCsv}
              >
                <Download className="h-4 w-4 text-brand" />
                <span>
                  {exportingCsv
                    ? "Exporting CSV..."
                    : `Export ${segmentFilter} Audience CSV`}
                </span>
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {exportError && (
                <p className="text-xs font-medium text-red-600">
                  {exportError}
                </p>
              )}
              {segmentsQuery.isLoading ? (
                <TableRowsSkeleton rows={5} cols={6} />
              ) : segmentsQuery.isError ? (
                <TableErrorState
                  message={
                    segmentsQuery.error instanceof ApiClientError
                      ? segmentsQuery.error.message
                      : "Unable to load customer RFM segments."
                  }
                  onRetry={() => segmentsQuery.refetch()}
                  retrying={segmentsQuery.isFetching}
                />
              ) : (segmentsQuery.data?.items ?? []).length === 0 ? (
                <TableEmptyState
                  icon={<Users className="h-5 w-5" />}
                  title="No customers found in this RFM segment"
                  description="Adjust the segment filter or search term to view matching buyers."
                  hasFilters={Boolean(segSearch || segmentFilter !== "ALL")}
                  onResetFilters={() => {
                    setSegSearchInput("");
                    setSegSearch("");
                    setSegmentFilter("ALL");
                    setSegPage(1);
                  }}
                />
              ) : (
                <>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Customer</TableHead>
                        <TableHead>Segment</TableHead>
                        <TableHead>Orders</TableHead>
                        <TableHead>Total Spent</TableHead>
                        <TableHead>Last Order</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(segmentsQuery.data?.items ?? []).map((cust) => {
                        const badgeVariant =
                          cust.segment === "VIP"
                            ? "default"
                            : cust.segment === "LOYAL"
                              ? "success"
                              : cust.segment === "AT_RISK"
                                ? "warning"
                                : "neutral";
                        const waNumber = cust.phone?.replace(/\D/g, "");
                        return (
                          <TableRow key={cust.id}>
                            <TableCell>
                              <p className="font-medium text-foreground">
                                {cust.name}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {cust.email}
                                {cust.phone ? ` · ${cust.phone}` : ""}
                              </p>
                            </TableCell>
                            <TableCell>
                              <Badge variant={badgeVariant}>
                                {cust.segment}
                              </Badge>
                            </TableCell>
                            <TableCell>{cust.orderCount}</TableCell>
                            <TableCell className="font-mono font-semibold text-foreground">
                              {formatBdt(cust.totalSpent)}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {formatDateTime(cust.lastOrderAt)} (
                              {cust.daysSinceLastOrder}d ago)
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="inline-flex items-center gap-1">
                                {waNumber && (
                                  <a
                                    href={`https://wa.me/${waNumber.startsWith("0") ? `88${waNumber}` : waNumber}?text=${encodeURIComponent(`Assalamu Alaikum ${cust.name}, special gadget offers are waiting for you at OZYIN!`)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    <Button size="sm" variant="ghost">
                                      <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                                    </Button>
                                  </a>
                                )}
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setInspectUserId(cust.id)}
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  <span>Inspect</span>
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>

                  {segmentsQuery.data?.meta &&
                    segmentsQuery.data.meta.totalPages > 1 && (
                      <div className="flex items-center justify-between border-t border-border pt-4">
                        <p className="text-xs text-muted-foreground">
                          Page {segmentsQuery.data.meta.page} of{" "}
                          {segmentsQuery.data.meta.totalPages} (
                          {segmentsQuery.data.meta.total} customers)
                        </p>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={segPage <= 1}
                            onClick={() =>
                              setSegPage((p) => Math.max(1, p - 1))
                            }
                          >
                            Prev
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={
                              segPage >= segmentsQuery.data.meta.totalPages
                            }
                            onClick={() => setSegPage((p) => p + 1)}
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
      ) : (
        <>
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
              placeholder="Search name, email or phone..."
            />

            <Select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value as "" | UserRole);
                setPage(1);
              }}
            >
              <option value="">All roles</option>
              <option value="USER">Customers (USER)</option>
              <option value="MODERATOR">Moderators</option>
              <option value="ADMIN">Admins</option>
            </Select>

            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as "" | UserStatus);
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="PENDING_VERIFICATION">Pending OTP</option>
              <option value="INACTIVE">Inactive</option>
              <option value="BLOCKED">Blocked</option>
            </Select>

            <Button type="submit" variant="secondary">
              Search
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Users Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Users className="h-4 w-4 text-brand" />
            <span>Accounts Directory</span>
          </CardTitle>
          {meta && (
            <span className="text-xs text-muted-foreground">
              {meta.total} accounts
            </span>
          )}
        </CardHeader>
        <CardContent>
          {usersQuery.isLoading ? (
            <TableRowsSkeleton rows={6} cols={7} />
          ) : usersQuery.isError ? (
            <TableErrorState
              message={
                usersQuery.error instanceof ApiClientError
                  ? usersQuery.error.message
                  : "Unable to load customer & staff accounts."
              }
              onRetry={() => usersQuery.refetch()}
              retrying={usersQuery.isFetching}
            />
          ) : users.length === 0 ? (
            <TableEmptyState
              icon={<Users className="h-5 w-5" />}
              title="No accounts match your filters"
              description="Clear search or role/status filters to browse all accounts."
              hasFilters={Boolean(search || roleFilter || statusFilter)}
              onResetFilters={() => {
                setSearchInput("");
                setSearch("");
                setRoleFilter("");
                setStatusFilter("");
                setPage(1);
              }}
            />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Orders</TableHead>
                    <TableHead>Joined</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell>
                        <p className="font-semibold text-foreground">{u.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {u.email}
                        </p>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {u.phone ?? "—"}
                      </TableCell>
                      <TableCell>
                        <Badge variant={ROLE_VARIANT[u.role]}>{u.role}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={STATUS_VARIANT[u.status]}>
                          {u.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs font-medium">
                        {u._count.orders} orders · {u._count.addresses} addr
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDateTime(u.createdAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setActionError(null);
                            setInspectUserId(u.id);
                          }}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Inspect</span>
                        </Button>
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
        </>
      )}

      {/* Inspect & Manage User Dialog */}
      <Dialog
        open={Boolean(inspectUserId)}
        onClose={() => setInspectUserId(null)}
        title={inspectedUser?.name ?? "Customer Profile"}
        description={inspectedUser?.email}
        className="max-w-2xl"
      >
        {detailQuery.isError ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-700">
            {detailQuery.error instanceof ApiClientError
              ? detailQuery.error.message
              : "Unable to load customer profile."}
          </div>
        ) : detailQuery.isLoading || !inspectedUser ? (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : (
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-3 gap-3 rounded-xl bg-surface-muted/70 p-3">
              <div>
                <p className="text-muted-foreground">Total Active Orders</p>
                <p className="text-base font-bold text-foreground">
                  {inspectedUser.stats.activeOrderCount}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Total Lifetime Spend</p>
                <p className="text-base font-bold text-foreground">
                  {formatBdt(inspectedUser.stats.totalSpent)}
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Phone</p>
                <div className="flex items-center gap-1.5">
                  <p className="font-mono font-semibold text-foreground">
                    {inspectedUser.phone ?? "Not provided"}
                  </p>
                  {inspectedUser.phone && (
                    <CopyButton value={inspectedUser.phone} iconOnly />
                  )}
                </div>
              </div>
            </div>

            {/* Admin Access Controls */}
            <div className="grid gap-3 rounded-xl border border-border p-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Account Status</Label>
                <Select
                  value={inspectedUser.status}
                  disabled={mutatingUser}
                  onChange={(e) => {
                    const next = e.target.value as UserStatus;
                    if (
                      next !== inspectedUser.status &&
                      (next === "ACTIVE" ||
                        next === "INACTIVE" ||
                        next === "BLOCKED")
                    ) {
                      setConfirmAccessChange({
                        type: "STATUS",
                        userId: inspectedUser.id,
                        value: next,
                        userName: inspectedUser.name,
                      });
                    }
                  }}
                >
                  {inspectedUser.status === "PENDING_VERIFICATION" && (
                    <option value="PENDING_VERIFICATION" disabled>
                      PENDING_VERIFICATION
                    </option>
                  )}
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                  <option value="BLOCKED">BLOCKED (Revokes Sessions)</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Account Role</Label>
                <Select
                  value={inspectedUser.role}
                  disabled={mutatingUser}
                  onChange={(e) => {
                    const nextRole = e.target.value as UserRole;
                    if (nextRole !== inspectedUser.role) {
                      setConfirmAccessChange({
                        type: "ROLE",
                        userId: inspectedUser.id,
                        value: nextRole,
                        userName: inspectedUser.name,
                      });
                    }
                  }}
                >
                  <option value="USER">USER (Customer)</option>
                  <option value="MODERATOR">MODERATOR</option>
                  <option value="ADMIN">ADMIN</option>
                </Select>
              </div>

              {actionError && (
                <p className="text-xs font-medium text-red-600 sm:col-span-2">
                  {actionError}
                </p>
              )}
            </div>

            {/* Saved Addresses */}
            <div>
              <h3 className="mb-2 font-semibold text-foreground">
                Saved Addresses ({inspectedUser.addresses.length})
              </h3>
              {inspectedUser.addresses.length === 0 ? (
                <p className="text-muted-foreground">No saved addresses.</p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {inspectedUser.addresses.map((addr) => (
                    <div
                      key={addr.id}
                      className="rounded-lg border border-border p-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-foreground">
                          {addr.fullName}
                        </span>
                        {addr.isDefault && (
                          <Badge variant="default">Default</Badge>
                        )}
                      </div>
                      <p className="text-muted-foreground">{addr.phone}</p>
                      <p className="mt-1">
                        {addr.street},{" "}
                        {[addr.area, addr.district, addr.division]
                          .filter(Boolean)
                          .join(", ")}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Orders */}
            <div>
              <h3 className="mb-2 font-semibold text-foreground">
                Recent Orders ({inspectedUser.recentOrders.length})
              </h3>
              {inspectedUser.recentOrders.length === 0 ? (
                <p className="text-muted-foreground">No orders placed yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {inspectedUser.recentOrders.map((o) => (
                    <div
                      key={o.id}
                      className="flex items-center justify-between rounded-lg border border-border px-3 py-2"
                    >
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/admin/orders/${o.id}`}
                          className="font-mono font-semibold text-brand hover:underline"
                        >
                          {o.orderNumber}
                        </Link>
                        <OrderStatusBadge status={o.status} />
                      </div>
                      <div className="text-right">
                        <span className="font-semibold">
                          {formatBdt(o.totalAmount)}
                        </span>
                        <span className="ml-2 text-muted-foreground">
                          {formatDateTime(o.createdAt)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Dialog>

      {/* Add Staff Member Dialog */}
      <Dialog
        open={createStaffOpen}
        onClose={closeCreateStaffDialog}
        title="Create Staff Account"
        description="Onboard a verified Moderator or Admin account ready to sign in immediately."
      >
        <form onSubmit={handleCreateStaff} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="staffName">Full Name</Label>
            <Input
              id="staffName"
              required
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              placeholder="e.g. Tariqul Islam"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="staffEmail">Work Email</Label>
            <Input
              id="staffEmail"
              type="email"
              required
              value={staffEmail}
              onChange={(e) => setStaffEmail(e.target.value)}
              placeholder="moderator@OZYIN.com"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="staffPhone">BD Mobile *</Label>
              <Input
                id="staffPhone"
                type="tel"
                required
                value={staffPhone}
                onChange={(e) => setStaffPhone(e.target.value)}
                placeholder="017XXXXXXXX"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="staffRole">Role</Label>
              <Select
                id="staffRole"
                value={staffRole}
                onChange={(e) =>
                  setStaffRole(e.target.value as "MODERATOR" | "ADMIN")
                }
              >
                <option value="MODERATOR">MODERATOR</option>
                <option value="ADMIN">ADMIN</option>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="staffPassword">Initial Password</Label>
            <Input
              id="staffPassword"
              type="password"
              required
              minLength={8}
              value={staffPassword}
              onChange={(e) => setStaffPassword(e.target.value)}
              placeholder="Minimum 8 characters"
            />
          </div>

          {staffError && (
            <p className="text-xs font-medium text-red-600">{staffError}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={closeCreateStaffDialog}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              loading={creatingStaff}
              loadingText="Creating..."
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Create Staff</span>
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={confirmAccessChange !== null}
        onClose={() => setConfirmAccessChange(null)}
        onConfirm={async () => {
          const pending = confirmAccessChange;
          if (!pending) return;
          setConfirmAccessChange(null);
          if (pending.type === "STATUS") {
            await handleStatusChange(pending.userId, pending.value);
          } else {
            await handleRoleChange(pending.userId, pending.value);
          }
        }}
        loading={mutatingUser}
        title={
          confirmAccessChange?.type === "STATUS"
            ? `Change Account Status to ${confirmAccessChange.value}?`
            : `Promote/Change Role to ${confirmAccessChange?.value ?? ""}?`
        }
        description={
          confirmAccessChange?.type === "STATUS"
            ? confirmAccessChange.value === "ACTIVE"
              ? `Reactivate ${confirmAccessChange.userName}'s account so they can sign in and place orders.`
              : `Setting ${confirmAccessChange.userName} to ${confirmAccessChange.value} will immediately revoke all active access and refresh sessions.`
            : `Changing ${confirmAccessChange?.userName ?? "this user"}'s role to ${confirmAccessChange?.value ?? ""} will immediately revoke all active sessions so the updated permissions take effect.`
        }
        confirmLabel="Confirm Change"
      />
    </div>
  );
}
