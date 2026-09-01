import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { Link } from "react-router-dom";
import { Image } from "@/components/ui/image";
import {
  Truck,
  Package,
  Users,
  ShoppingCart,
  Wallet,
  AlertTriangle,
  Boxes,
  ArrowLeftRight,
  Undo2,
  Scale,
} from "lucide-react";
import usePagination from "@/components/PaginationControls";

const roleLabels = {
  admin: "Admin",
  owner: "Owner",
  sales_manager: "Sales Manager",
  sales_agent: "Sales Agent",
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
    transfers: 0,
    returns: 0,
  });
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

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
          transfers,
          returns,
        ] = await Promise.all([
          base44.entities.Supplier.list(),
          base44.entities.Product.list(),
          base44.entities.Client.list(),
          base44.entities.Sale.list("-created_date", 200),
          base44.entities.ClientPayment.list("-created_date", 200),
          base44.entities.Dispute.list("-created_date", 200),
          base44.entities.GoodsReceipt.list("-created_date", 200),
          base44.entities.StockTransfer.list("-created_date", 200),
          base44.entities.Return.list("-created_date", 200),
        ]);

        setProducts(productList);
        const mySales =
          role === "sales_agent"
            ? sales.filter(
                (s) => s.seller_name === (user?.full_name || user?.phone),
              )
            : sales;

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
          payments: payments.length,
          sales: mySales.length,
          transfers: transfers.length,
          returns: returns.length,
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
      roles: ["admin", "owner", "sales_manager"],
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
      roles: ["admin", "owner"],
    },
    {
      label: "Stock Transfers",
      value: stats.transfers || 0,
      icon: ArrowLeftRight,
      to: "/stock-transfers",
      roles: ["admin", "owner", "sales_manager"],
    },
    {
      label: "Returns",
      value: stats.returns || 0,
      icon: Undo2,
      to: "/returns",
      roles: ["admin", "owner", "sales_manager", "sales_agent"],
    },
    {
      label: "Client Payments",
      value: stats.payments || 0,
      icon: Wallet,
      to: "/client-payments",
      roles: ["admin", "owner", "sales_manager"],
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
  const canSeeProducts = ["admin", "owner", "sales_manager"].includes(role);
  const {
    pageItems: previewProducts,
    Pag: ProductsPag,
  } = usePagination(products);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <span className="inline-flex items-center rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground">
          {roleLabels[role] || role}
        </span>
      </div>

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

      {canSeeProducts && previewProducts.length > 0 && (
        <div className="mt-8">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold">Products</h2>
            <Link
              to="/products"
              className="text-sm text-primary hover:underline"
            >
              View all
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {previewProducts.map((p) => (
              <Link
                key={p.id}
                to="/products"
                className="overflow-hidden rounded-xl border bg-card transition-shadow hover:shadow-md"
              >
                <div className="relative aspect-square w-full bg-muted">
                  {p.image_url ? (
                    <Image
                      src={p.image_url}
                      alt={p.name}
                      fittingType="cover"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-muted">
                      <Package className="h-10 w-10 text-muted-foreground" />
                    </div>
                  )}
                </div>
                <div className="p-3">
                  <p className="truncate font-medium">{p.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {(p.selling_price || 0).toLocaleString()} · stock{" "}
                    {p.stock_quantity || 0}
                  </p>
                </div>
              </Link>
            ))}
          </div>
          <ProductsPag />
        </div>
      )}
    </div>
  );
}
