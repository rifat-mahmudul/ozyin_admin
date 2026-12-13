import type { Metadata } from "next";
import { AdminAuthGuard } from "@/features/auth/admin-auth-guard";

export const metadata: Metadata = {
  title: "Admin Console",
};

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <AdminAuthGuard>{children}</AdminAuthGuard>;
}
