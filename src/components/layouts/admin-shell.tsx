"use client";

import { useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  Boxes,
  Briefcase,
  CreditCard,
  Eye,
  FolderTree,
  Gift,
  History,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Plus,
  Settings,
  ShieldAlert,
  ShoppingBag,
  ShoppingCart,
  Star,
  Tag,
  TicketPercent,
  Users,
  X,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode, useState } from "react";

import { BrandLogo } from "@/components/shared/brand-logo";
import { CommandPalette } from "@/components/shared/command-palette";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { RealtimeNotifications } from "@/components/shared/realtime-notifications";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn, getInitials } from "@/lib/utils";
import { logoutRequest } from "@/services/auth.service";
import type { UserProfile } from "@/types/api";

interface NavItem {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
  upcomingPhase?: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Overview",
    items: [
      {
        label: "Dashboard",
        href: "/admin",
        icon: LayoutDashboard,
      },
      {
        label: "Analytics & P&L",
        href: "/admin/analytics",
        icon: BarChart3,
      },
    ],
  },
  {
    title: "Catalog & Stock",
    items: [
      {
        label: "Products",
        href: "/admin/products",
        icon: Package,
      },
      {
        label: "Categories",
        href: "/admin/categories",
        icon: FolderTree,
      },
      {
        label: "Brands",
        href: "/admin/brands",
        icon: Tag,
      },
      {
        label: "Inventory",
        href: "/admin/inventory",
        icon: Boxes,
      },
    ],
  },
  {
    title: "Sales & Growth",
    items: [
      {
        label: "Orders",
        href: "/admin/orders",
        icon: ShoppingBag,
      },
      {
        label: "Payments",
        href: "/admin/payments",
        icon: CreditCard,
      },
      {
        label: "Viewer Retargeting",
        href: "/admin/product-views",
        icon: Eye,
      },
      {
        label: "Abandoned Carts",
        href: "/admin/abandoned-carts",
        icon: ShoppingCart,
      },
      {
        label: "Coupons",
        href: "/admin/coupons",
        icon: TicketPercent,
      },
      {
        label: "Offers & Popups",
        href: "/admin/offers",
        icon: Gift,
      },
      {
        label: "Hero Banners",
        href: "/admin/banners",
        icon: ImageIcon,
      },
      {
        label: "Flash Sales",
        href: "/admin/flash-sales",
        icon: Zap,
      },
      {
        label: "Bundles & Upsells",
        href: "/admin/bundles",
        icon: Layers,
      },
    ],
  },
  {
    title: "Trust & System",
    items: [
      {
        label: "Reviews",
        href: "/admin/reviews",
        icon: Star,
      },
      {
        label: "Support Chat",
        href: "/admin/support",
        icon: MessageSquare,
      },
      {
        label: "Careers & Hiring",
        href: "/admin/careers",
        icon: Briefcase,
      },
      {
        label: "COD Risk & Blocklist",
        href: "/admin/risk",
        icon: ShieldAlert,
      },
      {
        label: "Customers",
        href: "/admin/customers",
        icon: Users,
      },
      {
        label: "Staff Audit Logs",
        href: "/admin/audit-logs",
        icon: History,
      },
      {
        label: "Settings",
        href: "/admin/settings",
        icon: Settings,
      },
    ],
  },
];

function resolvePageMeta(pathname: string): { title: string; subtitle: string } {
  if (pathname === "/admin") {
    return {
      title: "Operations Overview",
      subtitle: "Live catalog, inventory health & system status",
    };
  }
  if (pathname === "/admin/products/new") {
    return {
      title: "Create Product",
      subtitle: "Configure variants, BDT pricing, stock & gallery photos",
    };
  }
  if (pathname.startsWith("/admin/products/")) {
    return {
      title: "Product Workspace",
      subtitle: "Update details, SKUs, pricing & gallery images",
    };
  }
  if (pathname === "/admin/products") {
    return {
      title: "Products",
      subtitle: "Search, filter & manage all store SKUs",
    };
  }
  if (pathname === "/admin/categories") {
    return {
      title: "Categories",
      subtitle: "Manage parent-child gadget taxonomy",
    };
  }
  if (pathname === "/admin/brands") {
    return {
      title: "Brands",
      subtitle: "Manage device & accessory manufacturers",
    };
  }
  if (pathname === "/admin/inventory") {
    return {
      title: "Inventory & Stock",
      subtitle: "Track on-hand, reserved & low-stock alerts",
    };
  }
  if (pathname === "/admin/orders") {
    return {
      title: "Orders",
      subtitle: "Manage fulfillment, courier dispatches & returns",
    };
  }
  if (pathname.startsWith("/admin/orders/")) {
    return {
      title: "Order Details",
      subtitle: "Inspect items, shipping info, payments & status timeline",
    };
  }
  if (pathname === "/admin/payments") {
    return {
      title: "Payments",
      subtitle: "Verify manual bKash/Nagad references & COD collections",
    };
  }
  if (pathname === "/admin/customers") {
    return {
      title: "Customers & Staff",
      subtitle: "View buyer profiles, access control & staff onboarding",
    };
  }
  if (pathname === "/admin/settings") {
    return {
      title: "Store Settings",
      subtitle: "Configure delivery charges, COD rules & merchant wallets",
    };
  }
  if (pathname === "/admin/coupons") {
    return {
      title: "Coupons & Promo Codes",
      subtitle: "Manage percentage & fixed discounts with usage caps",
    };
  }
  if (pathname === "/admin/offers") {
    return {
      title: "Custom Offers & Popups",
      subtitle: "First-order free delivery rules, discounts & popup offers",
    };
  }
  if (pathname === "/admin/banners") {
    return {
      title: "Storefront Hero Banners",
      subtitle: "Upload the 3 hero banner slots and link each banner to a product",
    };
  }
  if (pathname === "/admin/flash-sales") {
    return {
      title: "Scheduled Flash Sales",
      subtitle: "Time-bound campaign pricing, stock caps & live uplift tracking",
    };
  }
  if (pathname === "/admin/bundles") {
    return {
      title: "Product Bundles & Upsells",
      subtitle: "Combo rules that automatically boost Average Order Value (AOV)",
    };
  }
  if (pathname === "/admin/analytics") {
    return {
      title: "Analytics & Profit Reports",
      subtitle: "GMV, COGS-backed gross margins & top-selling SKUs",
    };
  }
  if (pathname === "/admin/risk") {
    return {
      title: "COD Risk & Phone Blacklist",
      subtitle: "Block fake COD orders or require advance delivery charge",
    };
  }
  if (pathname === "/admin/reviews") {
    return {
      title: "Verified Customer Reviews",
      subtitle: "Approve ratings, hide spam & post official OZYIN replies",
    };
  }
  if (pathname === "/admin/abandoned-carts") {
    return {
      title: "Abandoned Cart Recovery",
      subtitle: "Follow up on dropped checkouts & idle carts with recovery emails",
    };
  }
  if (pathname === "/admin/product-views") {
    return {
      title: "Product Views & Selling Insights",
      subtitle: "Track logged-in shopper views, SMS/Email retargeting & selling algorithm scores",
    };
  }
  if (pathname === "/admin/audit-logs") {
    return {
      title: "Staff Activity & Audit Logs",
      subtitle: "Complete history of staff updates across orders, stock & settings",
    };
  }
  if (pathname === "/admin/support") {
    return {
      title: "Live Support Inbox",
      subtitle: "Real-time customer chat support, ticket assignment & resolution",
    };
  }
  if (pathname === "/admin/careers") {
    return {
      title: "Careers & Talent Hiring",
      subtitle: "Publish open Ozyin roles and review candidate applications",
    };
  }
  return {
    title: "Admin Console",
    subtitle: "OZYIN Bangladesh Operations",
  };
}

export function AdminShell({
  user,
  children,
}: {
  user: UserProfile;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const pageMeta = resolvePageMeta(pathname);

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await logoutRequest().catch(() => undefined);
    } finally {
      queryClient.clear();
      setSigningOut(false);
      router.replace("/login");
    }
  };

  const sidebarContent = (
    <div className="relative flex h-full flex-col overflow-hidden bg-carbon text-zinc-100">
      {/* Subtle Signal Orange Atmospheric Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full bg-brand/20 blur-3xl"
      />

      {/* Brand Header */}
      <div className="relative z-10 flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-4">
        <Link href="/admin" className="flex items-center gap-2.5">
          <BrandLogo size="sm" onDark />
          <span className="rounded-md border border-brand/40 bg-brand/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-[#ff8a52]">
            Admin
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-white/10 hover:text-white lg:hidden cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Scrollable Navigation */}
      <nav
        className="scrollbar-carbon relative z-10 flex-1 space-y-5 overflow-y-auto px-3 py-4"
        aria-label="Admin navigation"
      >
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-500">
              {group.title}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.href === "/admin"
                    ? pathname === "/admin"
                    : pathname.startsWith(item.href);

                if (item.upcomingPhase) {
                  return (
                    <div
                      key={item.href}
                      aria-disabled="true"
                      className="flex items-center justify-between rounded-xl px-3 py-2 text-sm text-zinc-500 select-none"
                      title={`Planned for ${item.upcomingPhase}`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4" />
                        <span>{item.label}</span>
                      </span>
                      <span className="rounded-md bg-white/5 px-1.5 py-0.5 text-[10px] font-medium text-zinc-400">
                        {item.upcomingPhase}
                      </span>
                    </div>
                  );
                }

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "group relative flex items-center justify-between rounded-xl px-3 py-2 text-[13px] font-medium transition-all duration-150",
                      isActive
                        ? "bg-gradient-to-r from-brand/22 via-brand/12 to-transparent text-white font-semibold ring-1 ring-brand/35 shadow-[inset_3px_0_0_0_#fa5100]"
                        : "text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100",
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0 transition-colors duration-150",
                          isActive
                            ? "text-brand"
                            : "text-zinc-500 group-hover:text-zinc-200",
                        )}
                      />
                      <span>{item.label}</span>
                    </span>
                    {isActive && (
                      <span className="h-1.5 w-1.5 rounded-full bg-brand shadow-[0_0_8px_#fa5100]" />
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Operator Profile Dock */}
      <div className="relative z-10 shrink-0 border-t border-white/10 bg-white/[0.02] p-3">
        <Link
          href="/admin/settings"
          className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-2.5 transition-colors hover:border-brand/40"
        >
          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#ff6a22] to-brand text-xs font-bold text-white shadow-sm">
            {user.avatar && /^https?:\/\//i.test(user.avatar) ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.avatar}
                alt={user.name}
                className="h-full w-full rounded-lg object-cover"
              />
            ) : (
              getInitials(user.name)
            )}
            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-carbon bg-emerald-400" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-white">
              {user.name}
            </p>
            <p className="truncate text-[11px] text-zinc-400">{user.email}</p>
          </div>
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Obsidian Carbon Rail */}
      <aside className="hidden w-[256px] shrink-0 border-r border-carbon bg-carbon lg:block print:hidden">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden print:hidden">
          <div
            className="fixed inset-0 bg-carbon/55 backdrop-blur-md"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-[256px] border-r border-white/10 bg-carbon shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Full-Width Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border/80 bg-surface/85 px-4 shadow-[0_1px_0_rgba(12,14,20,0.04),0_8px_24px_-18px_rgba(12,14,20,0.08)] backdrop-blur-xl sm:px-6 print:hidden">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <span
              aria-hidden="true"
              className="hidden h-7 w-1 rounded-full bg-brand sm:inline-block"
            />
            <div>
              <h2 className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
                {pageMeta.title}
              </h2>
              <p className="hidden text-xs text-muted-foreground sm:block">
                {pageMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <CommandPalette />
            <Link href="/admin/orders" className="hidden md:inline-flex">
              <Button variant="outline" size="sm">
                <ShoppingBag className="h-3.5 w-3.5 text-brand" />
                <span>Orders</span>
              </Button>
            </Link>
            <Link href="/admin/products/new" className="hidden sm:inline-flex">
              <Button size="sm">
                <Plus className="h-3.5 w-3.5" />
                <span>New Product</span>
              </Button>
            </Link>
            <span
              aria-hidden="true"
              className="hidden h-5 w-px bg-border sm:inline-block"
            />
            <RealtimeNotifications />
            <Badge variant="default" className="hidden md:inline-flex">
              {user.role}
            </Badge>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setConfirmSignOut(true)}
              disabled={signingOut}
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </header>

        <main className="w-full flex-1 p-4 sm:p-5 lg:p-6">
          <div key={pathname} className="animate-page-in w-full">
            {children}
          </div>
        </main>
      </div>

      <ConfirmDialog
        open={confirmSignOut}
        onClose={() => {
          if (!signingOut) setConfirmSignOut(false);
        }}
        onConfirm={() => void handleLogout()}
        title="Sign out of OZYIN Admin?"
        description="Your current browser session will be closed and you will need to sign in again to access the Admin Console."
        confirmLabel="Yes, Sign Out"
        cancelLabel="Stay Signed In"
        variant="default"
        loading={signingOut}
      />
    </div>
  );
}
