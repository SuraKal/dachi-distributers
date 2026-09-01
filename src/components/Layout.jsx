import React, { useState } from "react";
import { Link, useLocation, Outlet } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";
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

const allRoles = ["admin", "owner", "sales_manager", "sales_agent"];

const navItems = [
  { label: "Dashboard", path: "/", icon: LayoutDashboard, roles: allRoles },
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
    roles: ["admin", "owner"],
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
    roles: ["admin", "owner", "sales_manager"],
  },
  { label: "Clients", path: "/clients", icon: Users, roles: allRoles },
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
    roles: ["admin", "owner", "sales_manager"],
  },
  {
    label: "Group Movements",
    path: "/group-transfers",
    icon: Layers,
    roles: ["admin", "owner", "sales_manager"],
  },
  { label: "Dispatch", path: "/dispatch", icon: Send, roles: allRoles },
  { label: "Returns", path: "/returns", icon: Undo2, roles: allRoles },
  {
    label: "Client Payments",
    path: "/client-payments",
    icon: Wallet,
    roles: ["admin", "owner", "sales_manager"],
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

function BottomNavigation({ user, location, onLogout }) {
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

  const handleNavClick = (path) => {
    if (moreOpen) setMoreOpen(false);
  };

  return (
    <>
      <nav
        className={cn(
          "fixed bottom-0 left-0 right-0 z-40",
          "bg-card border-t border-border",
          "lg:hidden",
        )}
      >
        <div className="grid grid-cols-5 gap-0">
          {primaryItems.map((item) => {
            const active = location.pathname === item.path;
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => handleNavClick(item.path)}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 px-2 py-2.5",
                  "text-xs font-medium transition-colors",
                  active
                    ? "text-primary"
                    : "text-muted-foreground active:text-accent-foreground",
                )}
                aria-current={active ? "page" : undefined}
              >
                <Icon
                  className={cn(
                    "h-5 w-5",
                    active && "text-primary",
                  )}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
          <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
            <SheetTrigger asChild>
              <button
                className={cn(
                  "flex flex-col items-center justify-center gap-1 px-2 py-2.5",
                  "text-xs font-medium text-muted-foreground",
                  "active:text-accent-foreground",
                )}
                aria-label="More navigation options"
              >
                <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
                <span>More</span>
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

      <div className="lg:hidden pb-20" />
    </>
  );
}

function DesktopSidebar({ user, location, onLogout }) {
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

  const handleLogout = async () => {
    logout(true);
  };

  return (
    <div className="flex min-h-screen bg-muted/30">
      <DesktopSidebar
        user={user}
        location={location}
        onLogout={handleLogout}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="hidden lg:flex lg:sticky lg:top-0 z-10 h-16 items-center justify-between border-b bg-card px-8">
          <div className="text-sm text-muted-foreground">
            Michot Distributor Internal System
          </div>
          <div className="flex items-center gap-4">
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
          <div className="mx-auto w-full max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>

      <BottomNavigation
        user={user}
        location={location}
        onLogout={handleLogout}
      />
    </div>
  );
}