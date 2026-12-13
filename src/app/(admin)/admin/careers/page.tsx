import { Suspense } from "react";

import { FullPageListSkeleton } from "@/components/ui/skeleton";
import { CareersManager } from "@/features/careers/careers-manager";

export default function CareersPage() {
  return (
    <Suspense fallback={<FullPageListSkeleton />}>
      <CareersManager />
    </Suspense>
  );
}
