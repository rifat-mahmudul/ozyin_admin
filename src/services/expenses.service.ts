import { apiRequest } from "@/lib/api-client";
import type {
  ExpenseCategory,
  ExpenseRecord,
  PaginationMeta,
} from "@/types/api";

export async function fetchAdminExpenses(params?: {
  page?: number;
  limit?: number;
  category?: ExpenseCategory;
  search?: string;
}): Promise<{
  items: ExpenseRecord[];
  totalAmount: string;
  meta: PaginationMeta;
}> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.category) qs.set("category", params.category);
  if (params?.search) qs.set("search", params.search);

  const query = qs.toString();
  const res = await apiRequest<{
    expenses: ExpenseRecord[];
    totalAmount: string;
  }>(`/expenses${query ? `?${query}` : ""}`);

  return {
    items: res.data?.expenses ?? [],
    totalAmount: res.data?.totalAmount ?? "0.00",
    meta: res.meta ?? { page: 1, limit: 20, total: 0, totalPages: 0 },
  };
}

export async function createAdminExpense(payload: {
  title: string;
  category: ExpenseCategory;
  amount: number;
  incurredAt?: string;
  note?: string | null;
}): Promise<ExpenseRecord> {
  const res = await apiRequest<{ expense: ExpenseRecord }>("/expenses", {
    method: "POST",
    body: payload,
  });
  return res.data!.expense;
}

export async function deleteAdminExpense(id: string): Promise<void> {
  await apiRequest(`/expenses/${id}`, { method: "DELETE" });
}
