"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BarChart3,
  Boxes,
  Briefcase,
  CornerDownLeft,
  CreditCard,
  FolderTree,
  History,
  LayoutDashboard,
  MessageSquare,
  Package,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Tag,
  TicketPercent,
  Users,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { formatBdt } from "@/lib/utils";
import { fetchProducts } from "@/services/catalog.service";
import { fetchAdminOrders } from "@/services/orders.service";
import { fetchAdminUsers } from "@/services/users.service";

interface QuickDestination {
  id: string;
  label: string;
  subtitle: string;
  href: string;
  keywords: string;
  icon: typeof LayoutDashboard;
  badge?: string;
}

const QUICK_DESTINATIONS: QuickDestination[] = [
  {
    id: "nav-new-product",
    label: "Create New Product",
    subtitle: "Launch a new gadget SKU, variant, and SEO metadata",
    href: "/admin/products/new",
    keywords: "new add product create sku gadget",
    icon: Plus,
    badge: "Action",
  },
  {
    id: "nav-overview",
    label: "Dashboard Overview",
    subtitle: "Live revenue, net profit, and store health signals",
    href: "/admin",
    keywords: "overview home kpi dashboard",
    icon: LayoutDashboard,
  },
  {
    id: "nav-orders",
    label: "Orders Queue",
    subtitle: "Manage fulfillment, courier tracking, and refunds",
    href: "/admin/orders",
    keywords: "orders shipping status dispatch refund",
    icon: ShoppingBag,
  },
  {
    id: "nav-product-views",
    label: "Viewer Retargeting & Selling Scores",
    subtitle: "Inspect logged-in product viewers, send SMS/Email promos & algorithm scores",
    href: "/admin/product-views",
    keywords: "views retargeting sms email algorithm selling trending leads",
    icon: Sparkles,
  },
  {
    id: "nav-abandoned",
    label: "Abandoned Carts",
    subtitle: "Recover incomplete checkouts and track conversion loss",
    href: "/admin/abandoned-carts",
    keywords: "abandoned carts recovery checkout",
    icon: ShoppingBag,
  },
  {
    id: "nav-products",
    label: "All Products",
    subtitle: "Search catalog, variants, prices, and publication state",
    href: "/admin/products",
    keywords: "products catalog variants pricing",
    icon: Package,
  },
  {
    id: "nav-inventory",
    label: "Inventory Control",
    subtitle: "Adjust SKU stock, low-stock alerts, and reserve counts",
    href: "/admin/inventory",
    keywords: "inventory stock reserve warehouse",
    icon: Boxes,
  },
  {
    id: "nav-analytics",
    label: "Financial Analytics & P&L",
    subtitle: "Revenue, COGS, net profit, and expense ledger",
    href: "/admin/analytics",
    keywords: "analytics profit loss revenue expenses pnl",
    icon: BarChart3,
  },
  {
    id: "nav-offers",
    label: "Campaign Offers & Popups",
    subtitle: "Configure home banner popups and auto discounts",
    href: "/admin/offers",
    keywords: "offers campaign popup auto discount promo",
    icon: Sparkles,
  },
  {
    id: "nav-flash-sales",
    label: "Scheduled Flash Sales",
    subtitle: "Time-limited deals, countdown offers, and variant stock caps",
    href: "/admin/flash-sales",
    keywords: "flash sale countdown limited deal discount",
    icon: Sparkles,
  },
  {
    id: "nav-bundles",
    label: "Product Bundles & Upsells",
    subtitle: "Combo discounts and cross-sell rules to raise AOV",
    href: "/admin/bundles",
    keywords: "bundle combo upsell cross sell aov",
    icon: Boxes,
  },
  {
    id: "nav-coupons",
    label: "Promo Coupons",
    subtitle: "Create percentage or fixed voucher codes",
    href: "/admin/coupons",
    keywords: "coupons promo voucher discount",
    icon: TicketPercent,
  },
  {
    id: "nav-payments",
    label: "Payments Ledger",
    subtitle: "SSLCommerz transactions and COD settlement records",
    href: "/admin/payments",
    keywords: "payments sslcommerz cod transactions",
    icon: CreditCard,
  },
  {
    id: "nav-customers",
    label: "Customers & Staff",
    subtitle: "Customer order history, LTV, and account status",
    href: "/admin/customers",
    keywords: "customers users buyers accounts staff",
    icon: Users,
  },
  {
    id: "nav-categories",
    label: "Categories",
    subtitle: "Manage storefront taxonomy and category sorting",
    href: "/admin/categories",
    keywords: "categories taxonomy tree",
    icon: FolderTree,
  },
  {
    id: "nav-brands",
    label: "Brands",
    subtitle: "Manage gadget manufacturer and house brands",
    href: "/admin/brands",
    keywords: "brands manufacturer",
    icon: Tag,
  },
  {
    id: "nav-reviews",
    label: "Verified Reviews",
    subtitle: "Moderate buyer ratings and post official store replies",
    href: "/admin/reviews",
    keywords: "reviews ratings comments moderation",
    icon: MessageSquare,
  },
  {
    id: "nav-support",
    label: "Live Support Chat",
    subtitle: "Reply to storefront customer chats and manage support tickets",
    href: "/admin/support",
    keywords: "support chat inbox live customer ticket",
    icon: MessageSquare,
  },
  {
    id: "nav-careers",
    label: "Careers & Hiring",
    subtitle: "Publish open job postings and review candidate applications",
    href: "/admin/careers",
    keywords: "careers hiring jobs applications resume hr",
    icon: Briefcase,
  },
  {
    id: "nav-audit-logs",
    label: "Staff Audit Logs",
    subtitle: "Security activity trail across staff logins and mutations",
    href: "/admin/audit-logs",
    keywords: "audit logs security trail staff history",
    icon: History,
  },
  {
    id: "nav-risk",
    label: "Risk & Fraud Shield",
    subtitle: "Review blocked phones, high-risk IPs, and suspicious orders",
    href: "/admin/risk",
    keywords: "risk fraud blocklist phone security",
    icon: ShieldAlert,
  },
  {
    id: "nav-settings",
    label: "Storefront Settings",
    subtitle: "Delivery fees, COD rules, store name, and checkout toggles",
    href: "/admin/settings",
    keywords: "settings store delivery charge config",
    icon: Settings,
  },
];

interface ResultItem {
  id: string;
  section: string;
  title: string;
  subtitle: string;
  href: string;
  badge?: string;
}

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const openRef = useRef(false);

  const openPalette = () => {
    openRef.current = true;
    setOpen(true);
    setSelectedIndex(0);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 20);
  };

  const closePalette = () => {
    openRef.current = false;
    setOpen(false);
    setQuery("");
    setDebouncedQuery("");
    setSelectedIndex(0);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (openRef.current) {
          closePalette();
        } else {
          openPalette();
        }
      } else if (e.key === "Escape" && openRef.current) {
        closePalette();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 220);
    return () => clearTimeout(timer);
  }, [query]);

  const shouldSearchRemote = open && debouncedQuery.length >= 2;

  const searchQuery = useQuery({
    queryKey: ["command-palette-search", debouncedQuery],
    enabled: shouldSearchRemote,
    staleTime: 15_000,
    queryFn: async () => {
      const [ordersRes, productsRes, usersRes] = await Promise.all([
        fetchAdminOrders({ limit: 4, search: debouncedQuery }).catch(() => ({
          items: [],
        })),
        fetchProducts({ limit: 4, search: debouncedQuery }).catch(() => ({
          items: [],
        })),
        fetchAdminUsers({ limit: 4, search: debouncedQuery }).catch(() => ({
          items: [],
        })),
      ]);
      return {
        orders: ordersRes.items,
        products: productsRes.items,
        users: usersRes.items,
      };
    },
  });

  const results = useMemo<ResultItem[]>(() => {
    const q = query.trim().toLowerCase();
    const list: ResultItem[] = [];

    if (shouldSearchRemote && searchQuery.data) {
      for (const ord of searchQuery.data.orders) {
        list.push({
          id: `order-${ord.id}`,
          section: "Orders",
          title: `${ord.orderNumber} — ${ord.customerName}`,
          subtitle: `${ord.customerPhone} • ${formatBdt(ord.totalAmount)}`,
          href: `/admin/orders/${ord.id}`,
          badge: ord.status,
        });
      }
      for (const prod of searchQuery.data.products) {
        list.push({
          id: `product-${prod.id}`,
          section: "Products",
          title: prod.name,
          subtitle: `${prod.variants[0]?.sku ?? prod.slug} • ${formatBdt(prod.variants[0]?.price ?? 0)}`,
          href: `/admin/products/${prod.id}`,
          badge: prod.status,
        });
      }
      for (const usr of searchQuery.data.users) {
        list.push({
          id: `user-${usr.id}`,
          section: "Customers",
          title: usr.name,
          subtitle: usr.email || usr.phone || "No contact info",
          href: `/admin/customers?search=${encodeURIComponent(usr.email || usr.phone || usr.name)}`,
          badge: usr.role,
        });
      }
    }

    const matchingNav = QUICK_DESTINATIONS.filter((dest) => {
      if (!q) return true;
      return (
        dest.label.toLowerCase().includes(q) ||
        dest.subtitle.toLowerCase().includes(q) ||
        dest.keywords.toLowerCase().includes(q)
      );
    }).slice(0, q ? 6 : 8);

    for (const nav of matchingNav) {
      list.push({
        id: nav.id,
        section: "Quick Jump",
        title: nav.label,
        subtitle: nav.subtitle,
        href: nav.href,
        badge: nav.badge,
      });
    }

    return list;
  }, [query, searchQuery.data, shouldSearchRemote]);

  const safeSelectedIdx =
    results.length === 0 ? 0 : Math.min(selectedIndex, results.length - 1);

  const navigateTo = (href: string) => {
    closePalette();
    router.push(href);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (results.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + results.length) % results.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = results[safeSelectedIdx];
      if (target) {
        navigateTo(target.href);
      }
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={openPalette}
        className="inline-flex h-8.5 items-center gap-2 rounded-lg border border-border bg-surface-subtle/90 px-2.5 text-xs text-muted-foreground transition-colors hover:border-brand/40 hover:bg-surface hover:text-foreground"
        aria-label="Open global command palette"
      >
        <Search className="h-3.5 w-3.5 text-brand" />
        <span className="hidden lg:inline">Quick search...</span>
        <kbd className="hidden rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-500 sm:inline-block">
          ⌘K
        </kbd>
      </button>

      <DialogPrimitive.Root
        open={open}
        onOpenChange={(next) => {
          if (next) {
            openPalette();
          } else {
            closePalette();
          }
        }}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-carbon/55 backdrop-blur-md transition-opacity duration-150" />
          <div className="pointer-events-none fixed inset-0 z-50 flex items-start justify-center px-4 pt-[10vh]">
            <DialogPrimitive.Content
              aria-label="Global Command Palette"
              className="animate-modal-pop pointer-events-auto relative w-full max-w-xl overflow-hidden rounded-2xl border border-border border-t-2 border-t-brand bg-surface shadow-[0_24px_64px_-12px_rgba(12,14,20,0.45)] focus:outline-none"
            >
            <DialogPrimitive.Title className="sr-only">
              Global Command Palette
            </DialogPrimitive.Title>
            {/* Search Input Header */}
            <div className="flex items-center gap-3 border-b border-border px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-brand" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelectedIndex(0);
                }}
                onKeyDown={handleInputKeyDown}
                placeholder="Search order #, phone, SKU, customer, or jump to page..."
                className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
              {searchQuery.isFetching && (
                <span className="shrink-0 text-[11px] font-medium text-brand">
                  Searching...
                </span>
              )}
              <button
                type="button"
                onClick={closePalette}
                className="rounded-md p-1 text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                aria-label="Close command palette"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Results List */}
            <div className="max-h-[58vh] overflow-y-auto p-2">
              {results.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-muted-foreground">
                  No matching orders, products, customers, or pages found for &ldquo;{query}&rdquo;.
                </div>
              ) : (
                <div className="space-y-1">
                  {results.map((item, idx) => {
                    const isSelected = idx === safeSelectedIdx;
                    const showHeader =
                      idx === 0 || results[idx - 1]?.section !== item.section;

                    return (
                      <div key={item.id}>
                        {showHeader && (
                          <div className="px-2.5 pb-1 pt-2 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                            {item.section}
                          </div>
                        )}
                        <button
                          type="button"
                          onMouseEnter={() => setSelectedIndex(idx)}
                          onClick={() => navigateTo(item.href)}
                          className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors ${
                            isSelected
                              ? "bg-brand/10 text-foreground"
                              : "text-foreground hover:bg-surface-subtle"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">
                              {item.title}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {item.subtitle}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            {item.badge && (
                              <span className="rounded-md border border-border bg-surface-subtle px-2 py-0.5 font-mono text-[10px] font-semibold text-zinc-600">
                                {item.badge}
                              </span>
                            )}
                            <ArrowRight
                              className={`h-3.5 w-3.5 ${
                                isSelected
                                  ? "text-brand"
                                  : "text-muted-foreground/60"
                              }`}
                            />
                          </div>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer Shortcuts */}
            <div className="flex items-center justify-between border-t border-border bg-surface-subtle px-4 py-2 text-[11px] text-muted-foreground">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <kbd className="rounded border border-border bg-surface px-1 py-0.5 font-mono text-[10px]">
                    ↑↓
                  </kbd>
                  navigate
                </span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="inline-flex items-center rounded border border-border bg-surface px-1 py-0.5 font-mono text-[10px]">
                    <CornerDownLeft className="h-2.5 w-2.5" />
                  </kbd>
                  open
                </span>
              </div>
              <span>Type 2+ chars to live-search Orders, SKUs &amp; Customers</span>
            </div>
            </DialogPrimitive.Content>
          </div>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  );
}
