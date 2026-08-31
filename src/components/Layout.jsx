import React, { useState, useEffect } from "react";
import { Link, useLocation, useNavigate, Outlet } from "react-router-dom";
import { base44 } from "@/api/base44Client";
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
} from "lucide-react";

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

export default function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  const handleLogout = async () => {
    await base44.auth.logout();
  };

  const NavLinks = () => (
    <nav className="flex flex-col gap-1 px-3">
      {navItems
        .filter((item) => item.roles.includes(user?.role || "admin"))
        .map((item) => {
          const active = location.pathname === item.path;
          const Icon = item.icon;
          return (
            <Link
              key={item.path}
              to={item.path}
              onClick={() => setOpen(false)}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {item.label}
            </Link>
          );
        })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-muted/30">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r bg-card lg:flex">
        <div className="flex h-16 items-center gap-2 border-b px-6">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Boxes className="h-5 w-5" />
          </div>
          <span className="text-base font-semibold tracking-tight">
            Distributor
          </span>
        </div>
        <div className="flex-1 overflow-y-auto py-4">
          <NavLinks />
        </div>
        <div className="border-t p-4">
          <div className="mb-2 truncate text-xs text-muted-foreground">
            {user?.email || "—"}
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-accent"
          >
            <LogOut className="h-4 w-4" /> Logout
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <div className="flex flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b bg-card px-4 lg:px-8">
          <div className="flex items-center gap-2 lg:hidden">
            <button
              onClick={() => setOpen(true)}
              className="rounded-lg p-2 hover:bg-accent"
            >
              <LayoutDashboard className="h-5 w-5" />
            </button>
            <span className="font-semibold">Distributor</span>
          </div>
          <div className="hidden text-sm text-muted-foreground lg:block">
            Distributor Internal System
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 lg:p-8">
          <Outlet />
        </main>
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setOpen(false)}
          />
          <aside className="absolute left-0 top-0 h-full w-72 bg-card shadow-xl">
            <div className="flex h-16 items-center justify-between border-b px-6">
              <span className="font-semibold">Menu</span>
              <button
                onClick={() => setOpen(false)}
                className="rounded-lg p-2 hover:bg-accent"
              >
                ✕
              </button>
            </div>
            <div className="py-4">
              <NavLinks />
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
