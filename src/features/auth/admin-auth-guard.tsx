"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldAlert } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode, Suspense, useEffect } from "react";

import { AdminShell } from "@/components/layouts/admin-shell";
import { Button } from "@/components/ui/button";
import { DashboardShellSkeleton } from "@/components/ui/skeleton";
import {
  setClientCsrfToken,
  setOnAuthFailureHandler,
} from "@/lib/api-client";
import { fetchCurrentUser, logoutRequest } from "@/services/auth.service";

function RouteAwareShellSkeleton() {
  const pathname = usePathname();
  return <DashboardShellSkeleton pathname={pathname} />;
}

export function AdminAuthGuard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const {
    data: user,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["auth", "me"],
    queryFn: fetchCurrentUser,
    retry: false,
    staleTime: 60 * 1000,
  });

  useEffect(() => {
    setOnAuthFailureHandler(() => {
      setClientCsrfToken(null);
      queryClient.clear();
      const target =
        typeof window !== "undefined"
          ? `${window.location.pathname}${window.location.search}`
          : "/admin";
      router.replace(
        target.startsWith("/admin")
          ? `/login?next=${encodeURIComponent(target)}`
          : "/login",
      );
    });
    return () => setOnAuthFailureHandler(null);
  }, [queryClient, router]);

  useEffect(() => {
    if (!isLoading && (isError || !user)) {
      const target =
        typeof window !== "undefined"
          ? `${window.location.pathname}${window.location.search}`
          : "/admin";
      router.replace(
        target.startsWith("/admin")
          ? `/login?next=${encodeURIComponent(target)}`
          : "/login",
      );
    }
  }, [isLoading, isError, user, router]);

  if (isLoading) {
    return (
      <Suspense fallback={<DashboardShellSkeleton />}>
        <RouteAwareShellSkeleton />
      </Suspense>
    );
  }

  if (isError || !user) {
    return null;
  }

  if (user.role !== "ADMIN") {
    const handleSignOut = async () => {
      await logoutRequest().catch(() => undefined);
      queryClient.clear();
      router.replace("/login");
    };

    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 text-center shadow-xs">
          <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-red-50 text-red-600">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h1 className="text-lg font-semibold text-foreground">
            Administrator access required
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Signed in as <span className="font-medium text-foreground">{user.email}</span>{" "}
            ({user.role}). Only ADMIN accounts can access this console.
          </p>
          <Button onClick={handleSignOut} className="mt-5 w-full">
            Sign out and switch account
          </Button>
        </div>
      </div>
    );
  }

  return <AdminShell user={user}>{children}</AdminShell>;
}
