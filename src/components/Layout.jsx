import React, { useState } from "react";
import { Link, useLocation, Outlet } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";
import { useNavBadges } from "@/lib/useNavBadges";
import {
  LayoutDashboard,
  Package,
  Users,
  Truck,
  ShoppingCart,
  ArrowLeftRight,
  Undo2,
  Scale,
  Wallet,
  LogOut,
  Store,
  Boxes,
  UserCog,
  ClipboardList,
  Banknote,
  Layers,
  Send,
  MoreHorizontal,
  Bell,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import NotificationsBell from "@/components/NotificationsBell";

const allRoles = [
  "admin",
  "owner",
  "sales_manager",
  "sales_agent",
  "store_manager",
];

const navItems = [
  { label: "Dashboard", path: "/", icon: LayoutDashboard, roles: allRoles },
  {
    label: "Notifications",
    path: "/notifications",
    icon: Bell,
    roles: allRoles,
  },
  {
    label: "Suppliers",
    path: "/suppliers",
    icon: Truck,
    roles: ["admin", "owner"],
  },
  {
    label: "Goods Receipts",
    path: "/goods-receipts",
    icon: Boxes,
    roles: ["admin", "owner", "store_manager"],
  },
  {
    label: "Supplier Payments",
    path: "/supplier-payments",
    icon: Banknote,
    roles: ["admin", "owner"],
  },
  {
    label: "Products",
    path: "/products",
    icon: Package,
    roles: ["admin", "owner", "store_manager"],
  },
  {
    label: "Clients",
    path: "/clients",
    icon: Users,
    roles: ["admin", "owner", "sales_manager", "sales_agent"],
  },
  {
    label: "Individual Distributors",
    path: "/individual-distributors",
    icon: Store,
    roles: ["admin", "owner"],
  },
  { label: "Sales", path: "/sales", icon: ShoppingCart, roles: allRoles },
  {
    label: "Stock Transfers",
    path: "/stock-transfers",
    icon: ArrowLeftRight,
    roles: ["admin", "owner", "sales_manager", "store_manager"],
  },
  {
    label: "Group Movements",
    path: "/group-transfers",
    icon: Layers,
    roles: ["admin", "owner", "sales_manager", "store_manager"],
  },
  { label: "Dispatch", path: "/dispatch", icon: Send, roles: allRoles },
  { label: "Returns", path: "/returns", icon: Undo2, roles: allRoles },
  {
    label: "Client Payments",
    path: "/client-payments",
    icon: Wallet,
    roles: ["admin", "owner", "sales_manager", "sales_agent"],
  },
  {
    label: "Disputes",
    path: "/disputes",
    icon: Scale,
    roles: ["admin", "owner"],
  },
  {
    label: "Daily Reports",
    path: "/daily-reports",
    icon: ClipboardList,
    roles: allRoles,
  },
  { label: "Users & Roles", path: "/users", icon: UserCog, roles: ["admin"] },
];

const PRIMARY_NAV_KEYS = ["/", "/clients", "/sales", "/dispatch"];

const BadgePill = ({ count }) => {
  if (!count || count <= 0) return null;
  return (
    <span className="ml-auto inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white shadow-sm">
      {count > 99 ? "99+" : count}
    </span>
  );
};

function BottomNavigation({ user, location, onLogout, badges }) {
  const [moreOpen, setMoreOpen] = useState(false);

  const filteredItems = navItems.filter((item) =>
    item.roles.includes(user?.role || "admin"),
  );

  const primaryItems = filteredItems.filter((item) =>
    PRIMARY_NAV_KEYS.includes(item.path),
  );
  const moreItems = filteredItems.filter(
    (item) => !PRIMARY_NAV_KEYS.includes(item.path),
  );

  const activePrimaryIndex = primaryItems.findIndex(
    (item) => location.pathname === item.path,
  );
  const anyMoreActive = moreItems.some(
    (item) => location.pathname === item.path,
  );
  const indicatorIndex =
    activePrimaryIndex >= 0 ? activePrimaryIndex : anyMoreActive ? 4 : -1;

  const handleNavClick = (path) => {
    if (moreOpen) setMoreOpen(false);
  };

  const moreBadgeTotal = moreItems.reduce(
    (sum, it) => sum + (badges[it.path] || 0),
    0,
  );

  return (
    <>
      <nav
        className={cn(
          "fixed bottom-3 left-3 right-3 z-40 lg:hidden",
          "rounded-[1.9rem] border border-white/60 bg-card/70 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.35)] backdrop-blur-2xl",
          "pb-[max(env(safe-area-inset-bottom),0px)]",
        )}
      >
        <div className="relative grid grid-cols-5 py-1.5">
          <span
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute top-[0.875rem] h-11 w-[20%]",
              "transition-[left,opacity] duration-500",
            )}
            style={{
              left: `${indicatorIndex >= 0 ? indicatorIndex * 20 : 0}%`,
              opacity: indicatorIndex >= 0 ? 1 : 0,
              transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            <span className="mx-auto block h-11 w-11 rounded-full bg-gradient-to-br from-primary to-primary/80 shadow-lg shadow-primary/40" />
          </span>

          {primaryItems.map((item) => {
            const active = location.pathname === item.path;
            const Icon = item.icon;
            const badge = badges[item.path] || 0;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => handleNavClick(item.path)}
                className="relative z-10 flex flex-col items-center justify-center gap-0.5 px-1 py-2"
                aria-current={active ? "page" : undefined}
              >
                <span className="relative flex h-11 w-11 items-center justify-center rounded-full">
                  <Icon
                    className={cn(
                      "h-5 w-5 transition-all duration-300",
                      active
                        ? "text-primary-foreground"
                        : "text-muted-foreground",
                    )}
                    aria-hidden="true"
                  />
                  {badge > 0 && (
                    <span className="absolute -right-1 -top-0.5 inline-flex min-w-[1.05rem] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold leading-4 text-white">
                      {badge > 99 ? "99+" : badge}
                    </span>
                  )}
                </span>
                <span
                  className={cn(
                    "text-[10px] font-semibold leading-none transition-colors duration-300",
                    active ? "text-primary" : "text-muted-foreground",
                  )}
                >
                  {item.label}
                </span>
              </Link>
            );
          })}
          <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
            <SheetTrigger asChild>
              <button
                className="relative z-10 flex flex-col items-center justify-center gap-0.5 px-1 py-2"
                aria-label="More navigation options"
              >
                <span className="relative flex h-11 w-11 items-center justify-center rounded-full">
                  <MoreHorizontal
                    className={cn(
                      "h-5 w-5 transition-all duration-300",
                      moreOpen || anyMoreActive
                        ? "text-primary-foreground"
                        : "text-muted-foreground",
                    )}
                    aria-hidden="true"
                  />
                  {moreBadgeTotal > 0 && (
                    <span className="absolute -right-1 -top-0.5 inline-flex min-w-[1.05rem] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold leading-4 text-white">
                      {moreBadgeTotal > 99 ? "99+" : moreBadgeTotal}
                    </span>
                  )}
                </span>
                <span
                  className={cn(
                    "text-[10px] font-semibold leading-none transition-colors duration-300",
                    moreOpen || anyMoreActive
                      ? "text-primary"
                      : "text-muted-foreground",
                  )}
                >
                  More
                </span>
              </button>
            </SheetTrigger>
            <SheetContent
              side="bottom"
              className="p-4 sm:max-w-sm"
              onOpenChange={(open) => !open && setMoreOpen(false)}
            >
              <SheetHeader>
                <SheetTitle className="text-base">More</SheetTitle>
              </SheetHeader>
              <div className="grid gap-2 mt-4">
                {moreItems.map((item) => {
                  const active = location.pathname === item.path;
                  const Icon = item.icon;
                  const badge = badges[item.path] || 0;
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      onClick={() => setMoreOpen(false)}
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                        active
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {item.label}
                      {badge > 0 && (
                        <BadgePill count={badge} />
                      )}
                    </Link>
                  );
                })}
                <hr className="my-2" />
                <button
                  onClick={onLogout}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                    "text-muted-foreground hover:bg-accent hover:text-accent-foreground w-full justify-start",
                  )}
                >
                  <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Logout
                </button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </nav>

      <div className="lg:hidden pb-24" />
    </>
  );
}

function DesktopSidebar({ user, location, onLogout, badges }) {
  const filteredItems = navItems.filter((item) =>
    item.roles.includes(user?.role || "admin"),
  );

  return (
    <aside className="hidden lg:flex lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:bg-card">
      <div className="flex h-16 items-center gap-2 border-b px-6">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Boxes className="h-5 w-5" />
        </div>
        <span className="text-base font-semibold tracking-tight">Michot Distributor</span>
      </div>
      <nav className="flex-1 overflow-y-auto py-4 px-3">
        {filteredItems.map((item) => {
          const active = location.pathname === item.path;
          const Icon = item.icon;
          const badge = badges[item.path] || 0;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {item.label}
              {badge > 0 && <BadgePill count={badge} />}
            </Link>
          );
        })}
      </nav>
      <div className="border-t p-4">
        <div className="mb-2 truncate text-xs text-muted-foreground">
          {user?.phone || user?.email || "—"}
        </div>
        <button
          onClick={onLogout}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-accent"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </div>
    </aside>
  );
}

export default function Layout() {
  const location = useLocation();
  const { user, logout } = useAuth();
  const badges = useNavBadges(user, location.pathname);

  const handleLogout = async () => {
    logout(true);
  };

  return (
    <div className="flex min-h-screen bg-muted/30">
      <DesktopSidebar
        user={user}
        location={location}
        onLogout={handleLogout}
        badges={badges}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="hidden lg:flex lg:sticky lg:top-0 z-10 h-16 items-center justify-between border-b bg-card px-8">
          <div className="text-sm text-muted-foreground">
            Michot Distributor Internal System
          </div>
          <div className="flex items-center gap-4">
            <NotificationsBell user={user} />
            <span className="truncate text-xs text-muted-foreground max-w-[200px]">
              {user?.phone || user?.email || "—"}
            </span>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleLogout}
              className="h-8 w-8"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </header>

        <main className="flex-1 px-4 py-4 lg:px-8 lg:py-6">
          <div
            key={location.pathname}
            className="mx-auto w-full max-w-7xl animate-page-in"
          >
            <Outlet />
          </div>
        </main>
      </div>

      <BottomNavigation
        user={user}
        location={location}
        onLogout={handleLogout}
        badges={badges}
      />
    </div>
  );
}