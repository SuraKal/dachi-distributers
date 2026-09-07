import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { Link } from "react-router-dom";
import { Image } from "@/components/ui/image";
import BestSellersCarousel from "@/components/BestSellersCarousel";
import { accessibleDispatches, recordsForDispatches } from "@/lib/dispatchAccess";
import {
  Truck,
  Package,
  Users,
  ShoppingCart,
  Wallet,
  AlertTriangle,
  Boxes,
  Undo2,
  Scale,
  Plus,
  Search,
} from "lucide-react";

const roleLabels = {
  admin: "Admin",
  owner: "Owner",
  sales_manager: "Sales Manager",
  sales_agent: "Sales Agent",
  store_manager: "Store Manager",
};

const HERO =
  "https://media.base44.com/images/public/6a914d3f9779f9760f9354d5/fbc09e9d5_generated_image.png";

export default function Dashboard() {
  const { user } = useAuth();
  const role = user?.role || "admin";
  const [stats, setStats] = useState({
    suppliers: 0,
    products: 0,
    clients: 0,
    totalPayable: 0,
    totalStock: 0,
    totalClientBalance: 0,
    pendingSales: 0,
    openDisputes: 0,
    pendingTransfers: 0,
    receipts: 0,
    payments: 0,
    sales: 0,
    returns: 0,
  });
  const [loading, setLoading] = useState(true);
  const [best, setBest] = useState([]);

  useEffect(() => {
    (async () => {
      try {
        const [
          suppliers,
          productList,
          clients,
          sales,
          payments,
          disputes,
          receipts,
          returns,
          saleItems,
          dispatches,
        ] = await Promise.all([
          base44.entities.Supplier.list(),
          base44.entities.Product.list(),
          base44.entities.Client.list(),
          base44.entities.Sale.list("-created_date", 200),
          base44.entities.ClientPayment.list("-created_date", 200),
          base44.entities.Dispute.list("-created_date", 200),
          base44.entities.GoodsReceipt.list("-created_date", 200),
          base44.entities.Return.list("-created_date", 200),
          base44.entities.SaleItem.list("-created_date", 2000).catch(() => []),
          base44.entities.Dispatch.list("-created_date", 200).catch(() => []),
        ]);

        const usesAssignedDispatches = ["sales_manager", "sales_agent"].includes(
          role,
        );
        const assignedDispatches = accessibleDispatches(dispatches, user, {
          includeClosed: true,
        });
        const visibleSales = usesAssignedDispatches
          ? recordsForDispatches(sales, assignedDispatches)
          : sales;
        const visiblePayments = usesAssignedDispatches
          ? recordsForDispatches(payments, assignedDispatches)
          : payments;
        const visibleReturns = usesAssignedDispatches
          ? recordsForDispatches(returns, assignedDispatches)
          : returns;

        const confirmedSaleIds = new Set(
          (visibleSales || [])
            .filter((s) => s.confirmation_status === "confirmed")
            .map((s) => s.id),
        );
        const soldByProduct = {};
        (saleItems || [])
          .filter((si) => confirmedSaleIds.has(si.sale_id))
          .forEach((si) => {
            soldByProduct[si.product_id] =
              (soldByProduct[si.product_id] || 0) + (si.quantity || 0);
          });
        setBest(
          productList
            .map((p) => ({ p, sold: soldByProduct[p.id] || 0 }))
            .filter((x) => x.sold > 0)
            .sort((a, b) => b.sold - a.sold)
            .slice(0, 5)
            .map((x, i) => ({ ...x, rank: i + 1 })),
        );

        const mySales = visibleSales;

        const totalPayable = suppliers.reduce(
          (s, x) => s + (x.payable_balance || 0),
          0,
        );
        const totalStock = productList.reduce(
          (s, x) => s + (x.stock_quantity || 0),
          0,
        );
        const totalClientBalance = clients.reduce(
          (s, x) => s + (x.balance || 0),
          0,
        );
        const pendingSales = mySales.filter(
          (s) => s.confirmation_status === "pending",
        ).length;
        const openDisputes = disputes.filter((d) => d.status === "open").length;
        const pendingTransfers = mySales.filter(
          (s) => s.transfer_status === "pending",
        ).length;

        setStats({
          suppliers: suppliers.length,
          products: productList.length,
          clients: clients.length,
          totalPayable,
          totalStock,
          totalClientBalance,
          pendingSales,
          openDisputes,
          pendingTransfers,
          receipts: receipts.length,
          payments: visiblePayments.length,
          sales: mySales.length,
          returns: visibleReturns.length,
        });
      } finally {
        setLoading(false);
      }
    })();
  }, [role, user]);

  const allCards = [
    {
      label: "Total Payable (Suppliers)",
      value: stats.totalPayable?.toLocaleString() || 0,
      icon: Truck,
      to: "/suppliers",
      roles: ["admin", "owner"],
    },
    {
      label: "Inventory Stock",
      value: stats.totalStock || 0,
      icon: Boxes,
      to: "/products",
      roles: ["admin", "owner", "store_manager"],
    },
    {
      label: "Clients",
      value: stats.clients || 0,
      icon: Users,
      to: "/clients",
      roles: ["admin", "owner", "sales_manager", "sales_agent"],
    },
    {
      label: "Client Balances",
      value: stats.totalClientBalance?.toLocaleString() || 0,
      icon: Users,
      to: "/clients",
      roles: ["admin", "owner"],
    },
    {
      label: "Sales Recorded",
      value: stats.sales || 0,
      icon: ShoppingCart,
      to: "/sales",
      roles: ["admin", "owner", "sales_manager", "sales_agent"],
    },
    {
      label: "Pending Confirmations",
      value: stats.pendingSales || 0,
      icon: AlertTriangle,
      to: "/sales",
      roles: ["admin", "owner", "sales_manager", "sales_agent"],
    },
    {
      label: "Pending Transfers",
      value: stats.pendingTransfers || 0,
      icon: Wallet,
      to: "/sales",
      roles: ["admin", "owner", "sales_manager", "sales_agent"],
    },
    {
      label: "Goods Receipts",
      value: stats.receipts || 0,
      icon: Package,
      to: "/goods-receipts",
      roles: ["admin", "owner", "store_manager", "sales_manager"],
    },
    {
      label: "Returns",
      value: stats.returns || 0,
      icon: Undo2,
      to: "/returns",
      roles: ["admin", "owner", "sales_manager", "sales_agent", "store_manager"],
    },
    {
      label: "Client Payments",
      value: stats.payments || 0,
      icon: Wallet,
      to: "/client-payments",
      roles: ["admin", "owner", "sales_manager", "sales_agent"],
    },
    {
      label: "Open Disputes",
      value: stats.openDisputes || 0,
      icon: Scale,
      to: "/disputes",
      roles: ["admin", "owner"],
    },
  ];

  const cards = allCards.filter((c) => c.roles.includes(role));

  const quickActions = [
    {
      label: "Record Sale",
      hint: "Create a sale & get client approval",
      icon: ShoppingCart,
      to: "/sales",
      roles: ["admin", "owner", "sales_manager", "sales_agent"],
    },
    {
      label: "New Dispatch",
      hint: "Send products to a team or distributor",
      icon: Plus,
      to: "/dispatch",
      roles: ["admin", "owner", "store_manager"],
    },
    {
      label: "Active Dispatches",
      hint: "Active, open dispatches",
      icon: Truck,
      to: "/dispatch",
      roles: [
        "admin",
        "owner",
        "sales_manager",
        "sales_agent",
        "store_manager",
      ],
    },
    {
      label: "Search Dispatches",
      hint: "Find any dispatch by code or product",
      icon: Search,
      to: "/dispatch",
      roles: ["store_manager"],
    },
  ];
  const quick = quickActions.filter((a) => a.roles.includes(role));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <span className="inline-flex items-center rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground">
          {roleLabels[role] || role}
        </span>
      </div>

      {best.length > 0 ? (
        <BestSellersCarousel items={best} />
      ) : (
        <div className="relative mb-6 overflow-hidden rounded-2xl border h-40">
          <Image src={HERO} fittingType="fill" className="h-full w-full" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/30 to-transparent" />
          <div className="absolute bottom-4 left-6 text-white">
            <h2 className="text-xl font-semibold">
              Welcome back{user?.full_name ? `, ${user.full_name}` : ""}
            </h2>
            <p className="text-sm text-white/80">
              Your distribution operations at a glance
            </p>
          </div>
        </div>
      )}

      {quick.length > 0 && (
        <div className="mb-6">
          <h3 className="mb-2 text-sm font-semibold text-muted-foreground">
            Quick actions
          </h3>
          <div className="flex flex-wrap gap-3">
            {quick.map((a) => {
              const Icon = a.icon;
              return (
                <Link
                  key={a.label}
                  to={a.to}
                  className="flex flex-1 items-center gap-3 rounded-xl border bg-card p-3 transition-shadow hover:shadow-md sm:min-w-[180px] sm:p-4"
                >
                  <Icon className="h-5 w-5 shrink-0 text-primary" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{a.label}</p>
                    <p className="hidden text-xs text-muted-foreground sm:block">
                      {a.hint}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.label}
              to={c.to}
              className="rounded-xl border bg-card p-5 transition-shadow hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{c.label}</span>
                <Icon className="h-4 w-4 text-muted-foreground" />
              </div>
              <div className="mt-3 text-2xl font-semibold">
                {loading ? "…" : c.value}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
