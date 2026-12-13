import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { CustomersManager } from "@/features/customers/customers-manager";

export default function AdminCustomersPage() {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <CustomersManager />
    </Suspense>
  );
}
