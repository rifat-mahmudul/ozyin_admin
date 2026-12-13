import { Suspense } from "react";

import { FullPageListSkeleton } from "@/components/ui/skeleton";
import { SupportChatManager } from "@/features/support-chat/support-chat-manager";

export default function SupportChatPage() {
  return (
    <Suspense fallback={<FullPageListSkeleton />}>
      <SupportChatManager />
    </Suspense>
  );
}
