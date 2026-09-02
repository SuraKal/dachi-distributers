import React, { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useParams, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import BackButton from "@/components/BackButton";
import { useToast } from "@/components/ui/use-toast";
import { Lock, LockOpen, BadgeCheck } from "lucide-react";
import { notifyStoreManagers, notifyAdmins } from "@/lib/notify";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import usePagination from "@/components/PaginationControls";
import { cn } from "@/lib/utils";

const today = () => new Date().toISOString().slice(0, 10);

const statusColor = {
  pending: "bg-amber-100 text-amber-800",
  accepted: "bg-blue-100 text-blue-800",
  rejected: "bg-red-100 text-red-800",
  completed: "bg-emerald-100 text-emerald-800",
};

const roleLabel = {
  admin: "Admin",
  owner: "Owner",
  sales_manager: "Sales Manager",
  store_manager: "Store Manager",
  sales_agent: "Sales Agent",
};

function LinkedList({ loading, rows: unfiltered, pageItems, colSpan, emptyText, children }) {
  if (loading)
    return (
      <TableCell colSpan={colSpan} className="text-center text-muted-foreground py-6">
        Loading…
      </TableCell>
    );
  if (!unfiltered.length)
    return (
      <TableCell colSpan={colSpan} className="text-center text-muted-foreground py-6">
        {emptyText}
      </TableCell>
    );
  return pageItems.map((r) => children(r));
}

export default function DispatchDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const role = user?.role || "admin";
  const me = user?.full_name || user?.phone || "";
  const { toast } = useToast();
  const [d, setD] = useState(null);
  const [items, setItems] = useState([]);
  const [users, setUsers] = useState([]);
  const [sales, setSales] = useState([]);
  const [returns, setReturns] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [reports, setReports] = useState([]);
  const [groupMovements, setGroupMovements] = useState([]);
  const [payments, setPayments] = useState([]);
  const [saleItems, setSaleItems] = useState([]);
  const [allReturnItems, setAllReturnItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("ledger");
  const pSales = usePagination(sales);
  const pReturns = usePagination(returns);
  const pDisputes = usePagination(disputes);
  const pReports = usePagination(reports);
  const pGroupMovements = usePagination(groupMovements);
  const pPayments = usePagination(payments);

  const load = async () => {
    setLoading(true);
    try {
      const disp = await base44.entities.Dispatch.get(id);
      const code = disp?.code || "";
      const byId = async (e) => base44.entities[e].filter({ dispatch_id: id });
      const byCode = async (e) =>
        code &&
        (await base44.entities[e].filter({ dispatch_code: code }).catch(() => []));
      const merge = (a, b) => {
        const map = new Map();
        [...(a || []), ...(b || [])].forEach((r) => map.set(r.id, r));
        return [...map.values()];
      };
      const [s, r, dis, rep, gt, cp, userList] = await Promise.all([
        Promise.all([byId("Sale"), byCode("Sale")]),
        Promise.all([byId("Return"), byCode("Return")]),
        Promise.all([byId("Dispute"), byCode("Dispute")]),
        Promise.all([byId("DailyReport"), byCode("DailyReport")]),
        Promise.all([byId("GroupTransfer"), byCode("GroupTransfer")]),
        Promise.all([byId("ClientPayment"), byCode("ClientPayment")]),
        base44.entities.User.list().catch(() => []),
      ]);
      const [saleItems, allReturnItems] = await Promise.all([
        base44.entities.SaleItem.list("-created_date", 500),
        base44.entities.Return.list("-created_date", 500),
      ]);
      setD(disp);
      setUsers(userList || []);
      setItems(
        disp
          ? (
              await base44.entities.DispatchItem.filter({ dispatch_id: id }).catch(
                () => [],
              )
            )
          : [],
      );
      setSales(merge(s[0], s[1]));
      setReturns(merge(r[0], r[1]));
      setDisputes(merge(dis[0], dis[1]));
      setReports(merge(rep[0], rep[1]));
      setGroupMovements(merge(gt[0], gt[1]));
      setPayments(merge(cp[0], cp[1]));
      setSaleItems(saleItems);
      setAllReturnItems(allReturnItems);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    setTab("ledger");
    load();
  }, [id]);

  const setStatus = async (status) => {
    await base44.entities.Dispatch.update(id, { status });
    await load();
  };

  const canAccept =
    d &&
    d.status === "pending" &&
    (role === "admin" ||
      role === "store_manager" ||
      (role === "sales_manager" && d.manager_id === user.id) ||
      (role === "sales_agent" &&
        (d.agent_ids || "").split(",").includes(user.id)));
  const canComplete =
    d &&
    d.status === "accepted" &&
    (["admin", "store_manager"].includes(role) ||
      (role === "sales_manager" && d.manager_id === user.id));

  const canValidate = ["admin", "store_manager"].includes(role);
  const canToggleClosed =
    d &&
    ["admin", "store_manager"].includes(role) &&
    (d.status === "accepted" || d.status === "completed");
  const canRecordSale = ["admin", "owner", "sales_manager", "sales_agent"].includes(role);
  const canRecordReturn = ["admin", "owner", "store_manager", "sales_manager", "sales_agent"].includes(role);
  const canOpenDispute = ["admin", "owner"].includes(role);
  const canRecordPayment = ["admin", "owner", "sales_manager"].includes(role);
  const canGroupMovements = ["admin", "owner", "sales_manager", "store_manager"].includes(role);

  const toggleClosed = async () => {
    const closing = !d.is_closed;
    if (closing) {
      const financials = {
        cash: sales.reduce((a, s) => a + (s.cash_amount || 0), 0),
        credit: sales.reduce((a, s) => a + (s.credit_amount || 0), 0),
        transfer: sales.reduce((a, s) => a + (s.transfer_amount || 0), 0),
      };
      await notifyAdmins(users, {
        type: "dispatch_closed",
        title: `Dispatch ${d.code} closed — report sent`,
        message: `${d.code}: ${totalSold ?? 0} sold, ${totalReturned ?? 0} returned, ${totalRemaining ?? 0} remaining — cash ${financials.cash.toLocaleString()}, credit ${financials.credit.toLocaleString()}, transfer ${financials.transfer.toLocaleString()}.`,
        dispatch_id: id,
        dispatch_code: d.code,
      });
      await notifyStoreManagers(users, {
        type: "dispatch_closed",
        title: `Dispatch ${d.code} closed`,
        message: `Dispatch ${d.code} was closed by ${me}. Final: ${totalSold ?? 0} sold, ${totalReturned ?? 0} returned, ${totalRemaining ?? 0} remaining.`,
        dispatch_id: id,
        dispatch_code: d.code,
      });
    }
    await base44.entities.Dispatch.update(id, {
      is_closed: closing,
      closed_by: closing ? me : "",
      closed_at: closing ? today() : "",
    });
    toast({ title: `Dispatch ${d.code} ${closing ? "closed" : "reopened"}` });
    await load();
  };

  const ledger = useMemo(() => {
    if (!d) return [];
    const rows =
      items.length > 0
        ? items
        : [
            {
              product_id: d.product_id || "",
              product_name: d.product_name || "",
              unit: d.unit || "",
              quantity: d.quantity || 0,
            },
          ];
    const saleIds = new Set(sales.map((s) => s.id));
    return rows.map((it) => {
      const sold = saleItems
        .filter(
          (si) =>
            saleIds.has(si.sale_id) && si.product_id === it.product_id,
        )
        .reduce((a, x) => a + (x.quantity || 0), 0);
      const returned = allReturnItems
        .filter(
          (r) =>
            (r.dispatch_id === id || r.dispatch_code === d.code) &&
            r.product_id === it.product_id &&
            r.status === "approved",
        )
        .reduce((a, x) => a + (x.quantity || 0), 0);
      return {
        ...it,
        product_name: it.product_name || "—",
        sold,
        returned,
        remaining: Math.max(0, (it.quantity || 0) - sold - returned),
      };
    });
  }, [d, items, sales, id, saleItems, allReturnItems]);

  const totalDispatched = ledger.reduce((a, x) => a + (x.quantity || 0), 0);
  const totalSold = ledger.reduce((a, x) => a + (x.sold || 0), 0);
  const totalReturned = ledger.reduce((a, x) => a + (x.returned || 0), 0);
  const totalRemaining = ledger.reduce((a, x) => a + (x.remaining || 0), 0);

  const finance = useMemo(() => {
    const sum = (k) => sales.reduce((a, s) => a + (s[k] || 0), 0);
    return {
      cash: sum("cash_amount"),
      credit: sum("credit_amount"),
      transfer: sum("transfer_amount"),
      total: sum("total_amount"),
    };
  }, [sales]);

  const tabs = [
    { key: "ledger", label: "Stock ledger", count: ledger.length },
    { key: "sales", label: "Linked sales", count: sales.length },
    { key: "returns", label: "Returns", count: returns.length },
    { key: "disputes", label: "Disputes", count: disputes.length },
    { key: "reports", label: "Reports", count: reports.length },
    { key: "groups", label: "Group movements", count: groupMovements.length },
    { key: "payments", label: "Payments", count: payments.length },
  ];

  const syncHeaderValidated = async () => {
    const its = await base44.entities.DispatchItem.filter({
      dispatch_id: id,
    }).catch(() => []);
    const allValidated = its.length > 0 && its.every((it) => it.validated);
    await base44.entities.Dispatch.update(id, {
      validated: allValidated,
      validated_by: allValidated ? me : d.validated_by || "",
      validated_date: allValidated ? today() : d.validated_date || "",
    });
  };

  const validateLine = async (row, checked) => {
    if (row.id) {
      await base44.entities.DispatchItem.update(row.id, {
        validated: checked,
        validated_by: checked ? me : "",
        validated_date: checked ? today() : "",
      });
    }
    if (checked && (row.remaining || 0) > 0) {
      await notifyStoreManagers(users, {
        type: "dispatch_missing",
        title: `Unaccounted stock — ${d.code}`,
        message: `Dispatch ${d.code}: ${row.remaining} ${row.unit || "unit(s)"} of ${row.product_name} unaccounted (dispatched ${row.quantity}, sold ${row.sold}, returned ${row.returned}).`,
        dispatch_id: id,
        dispatch_code: d.code,
      });
    }
    await syncHeaderValidated();
    await load();
  };

  const validateAll = async () => {
    const missing = [];
    for (const row of ledger) {
      if (!row.id) continue;
      await base44.entities.DispatchItem.update(row.id, {
        validated: true,
        validated_by: me,
        validated_date: today(),
      });
      if ((row.remaining || 0) > 0) missing.push(row);
    }
    if (missing.length) {
      await notifyStoreManagers(users, {
        type: "dispatch_missing",
        title: `Unaccounted stock — ${d.code}`,
        message: `Dispatch ${d.code}: ${missing
          .map((r) => `${r.remaining} ${r.product_name}`)
          .join(", ")} not accounted for.`,
        dispatch_id: id,
        dispatch_code: d.code,
      });
    }
    await syncHeaderValidated();
    await load();
    toast({
      title: missing.length
        ? `Dispatch ${d.code} validated — missing items flagged`
        : `Dispatch ${d.code} fully validated`,
    });
  };

  if (loading)
    return (
      <div className="py-10 text-center text-muted-foreground">Loading…</div>
    );
  if (!d)
    return (
      <div className="py-10 text-center text-muted-foreground">
        Dispatch not found.
      </div>
    );

  return (
    <div>
      <BackButton label="Back" className="mb-4 -ml-1" />

      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {d.code || "Dispatch"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {d.product_name || "—"}{" "}
            <span className="text-xs text-muted-foreground">
              ({(d.product_count || items.length) || 1} line
              {((d.product_count || items.length) || 1) === 1 ? "" : "s"}){" "}
            </span>
            · {totalDispatched} units dispatched on {d.date}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                d.type === "individual"
                  ? "bg-violet-100 text-violet-800"
                  : "bg-sky-100 text-sky-800"
              }`}
            >
              {d.type === "individual" ? "Individual" : "In-house"}
            </span>
            {d.status === "accepted" || d.status === "completed" ? (
              <span
                className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                  d.is_closed
                    ? "bg-zinc-200 text-zinc-600"
                    : "bg-emerald-100 text-emerald-700"
                }`}
              >
                {d.is_closed ? "Closed" : "Open"}
              </span>
            ) : null}
            {d.validated ? (
              <span className="inline-flex rounded-full px-2 py-0.5 text-xs font-medium bg-emerald-100 text-emerald-700">
                Validated
              </span>
            ) : canValidate && items.length ? (
              <span className="inline-flex rounded-full px-2 py-0.5 text-xs font-medium bg-amber-100 text-amber-800">
                Needs validation
              </span>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${statusColor[d.status] || ""}`}
          >
            {d.status}
          </span>
          {canAccept && (
            <>
              <Button size="sm" onClick={() => setStatus("accepted")}>
                Accept
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setStatus("rejected")}
              >
                Reject
              </Button>
            </>
          )}
          {canComplete && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setStatus("completed")}
            >
              Mark Completed
            </Button>
          )}
          {canToggleClosed && (
            <Button size="sm" variant="outline" onClick={toggleClosed}>
              {d.is_closed ? (
                <>
                  <LockOpen className="h-4 w-4 mr-1" /> Reopen
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4 mr-1" /> Close dispatch
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      <div
        className={`grid gap-4 sm:grid-cols-2 mb-6 ${
          d.type === "individual" ? "lg:grid-cols-4" : "lg:grid-cols-3"
        }`}
      >
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Created by</p>
          <p className="font-medium">
            {d.from_name}{" "}
            <span className="text-xs text-muted-foreground">
              ({roleLabel[d.from_type] || d.from_type})
            </span>
          </p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">
            {d.type === "individual" ? "Distributor" : "Sales Manager"}
          </p>
          <p className="font-medium">
            {d.type === "individual" ? d.distributor_name || "—" : d.manager_name || "—"}
            {d.type === "individual" && d.distributor_id ? (
              <Link
                to={`/individual-distributors/${d.distributor_id}`}
                className="ml-1 text-xs text-primary hover:underline"
              >
                (profile)
              </Link>
            ) : null}
          </p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">
            {d.type === "individual" ? "Dispatch Note" : "Sales Agents"}
          </p>
          <p className="font-medium">
            {d.type === "individual"
              ? d.note || "Individual distributor dispatch"
              : d.agent_names || "—"}
          </p>
        </div>
        {d.type === "individual" && (
          <div className="rounded-xl border bg-card p-4">
            <p className="text-xs text-muted-foreground">Payment</p>
            <p className="font-medium">
              {d.payment_method || "—"}
              {d.payment_method === "transfer" && d.transfer_reference
                ? ` · ${d.transfer_reference}`
                : ""}
            </p>
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Dispatched</p>
          <p className="font-medium">{totalDispatched} units</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Sold</p>
          <p className="font-medium text-emerald-700">{totalSold} units</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Returned</p>
          <p className="font-medium text-amber-700">{totalReturned} units</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Remaining</p>
          <p className="font-medium">{totalRemaining} units</p>
        </div>
      </div>

      <div className="rounded-xl border bg-card p-4 mb-6">
        <p className="text-xs text-muted-foreground mb-2">
          Money accounted for by this dispatch (from linked sales)
        </p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs text-muted-foreground">Total sales value</p>
            <p className="font-medium">{(finance.total || 0).toLocaleString()}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Cash</p>
            <p className="font-medium text-emerald-700">
              {(finance.cash || 0).toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Credit</p>
            <p className="font-medium text-amber-700">
              {(finance.credit || 0).toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Transfer</p>
            <p className="font-medium">
              {(finance.transfer || 0).toLocaleString()}
            </p>
          </div>
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          Verify these against the day's returns and client payments before
          closing the dispatch.
        </p>
      </div>

      {d.note && (
        <p className="text-sm text-muted-foreground mb-6">
          {d.note}
          {d.type === "individual" && d.agent_names
            ? ` — Agents: ${d.agent_names}`
            : ""}
        </p>
      )}

      {d.is_closed && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          This dispatch is closed. New sales, returns, disputes, reports, group
          movements and payments can no longer be linked to it.
        </div>
      )}

      <div className="flex flex-wrap gap-2 mb-6">
        {canRecordSale && (
          <Link to={`/sales?dispatch=${id}`}>
            <Button
              size="sm"
              variant="secondary"
              disabled={d.is_closed}
              title={d.is_closed ? "Dispatch closed" : ""}
            >
              Record Sale
            </Button>
          </Link>
        )}
        {canRecordReturn && (
          <Link to={`/returns?dispatch=${id}`}>
            <Button
              size="sm"
              variant="secondary"
              disabled={d.is_closed}
              title={d.is_closed ? "Dispatch closed" : ""}
            >
              Record Return
            </Button>
          </Link>
        )}
        {canOpenDispute && (
          <Link to={`/disputes?dispatch=${id}`}>
            <Button
              size="sm"
              variant="secondary"
              disabled={d.is_closed}
              title={d.is_closed ? "Dispatch closed" : ""}
            >
              Open Dispute
            </Button>
          </Link>
        )}
        {canRecordPayment && (
          <Link to={`/client-payments?dispatch=${id}`}>
            <Button
              size="sm"
              variant="secondary"
              disabled={d.is_closed}
              title={d.is_closed ? "Dispatch closed" : ""}
            >
              Record Payment
            </Button>
          </Link>
        )}
        {canGroupMovements && d.type === "in_house" && (
          <Link to={`/group-transfers?dispatch=${id}`}>
            <Button
              size="sm"
              variant="secondary"
              disabled={d.is_closed}
              title={d.is_closed ? "Dispatch closed" : ""}
            >
              Group Movement
            </Button>
          </Link>
        )}
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors",
              tab === t.key
                ? "border-primary bg-primary text-primary-foreground"
                : "border-input bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
            )}
          >
            {t.label}
            <span
              className={cn(
                "rounded-full px-1.5 text-xs",
                tab === t.key ? "bg-white/20" : "bg-muted",
              )}
            >
              {t.count}
            </span>
          </button>
        ))}
      </div>

      <div className="grid gap-6">
        <section className={tab === "ledger" ? "" : "hidden"}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <h2 className="text-lg font-semibold">
              Products & stock ledger ({ledger.length})
            </h2>
            {canValidate && ledger.some((it) => !it.validated) && (
              <Button size="sm" variant="outline" onClick={validateAll}>
                <BadgeCheck className="h-4 w-4 mr-1" /> Validate all
              </Button>
            )}
          </div>
          {canValidate && (
            <p className="text-sm text-muted-foreground mb-3">
              Store manager validation: check each line against what was sold
              and returned. A positive "Remaining" value means product is
              unaccounted for — it will be flagged and a notification is sent
              to store managers automatically.
            </p>
          )}
          <div className="rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Unit</TableHead>
                  <TableHead className="text-right">Dispatched</TableHead>
                  <TableHead className="text-right">Sold</TableHead>
                  <TableHead className="text-right">Returned</TableHead>
                  <TableHead className="text-right">Remaining</TableHead>
                  <TableHead>Validated</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ledger.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="text-center text-muted-foreground py-6"
                    >
                      No products on this dispatch.
                    </TableCell>
                  </TableRow>
                ) : (
                  ledger.map((it, i) => (
                    <TableRow key={it.id || i}>
                      <TableCell className="font-medium">
                        {it.product_name}
                      </TableCell>
                      <TableCell>{it.unit || "—"}</TableCell>
                      <TableCell className="text-right">
                        {it.quantity || 0}
                      </TableCell>
                      <TableCell className="text-right text-emerald-700">
                        {it.sold || 0}
                      </TableCell>
                      <TableCell className="text-right text-amber-700">
                        {it.returned || 0}
                      </TableCell>
                      <TableCell className="text-right">
                        <span
                          className={
                            it.remaining > 0
                              ? "font-semibold text-red-600"
                              : "text-emerald-700"
                          }
                        >
                          {it.remaining || 0}
                        </span>
                        {it.remaining > 0 && !it.validated ? (
                          <span className="block text-xs text-red-500">
                            unaccounted
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        {canValidate ? (
                          <label className="flex items-center gap-2 text-sm">
                            <input
                              type="checkbox"
                              checked={!!it.validated}
                              onChange={(e) =>
                                validateLine(it, e.target.checked)
                              }
                              className="h-4 w-4"
                            />
                            <span className="text-muted-foreground">
                              {it.validated
                                ? it.validated_by
                                  ? `${it.validated_by} · ${it.validated_date}`
                                  : "Validated"
                                : "Pending"}
                            </span>
                          </label>
                        ) : it.validated ? (
                          <span className="text-xs text-muted-foreground">
                            {it.validated_by || "Validated"}
                            {it.validated_date ? ` · ${it.validated_date}` : ""}
                          </span>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </section>

        <section className={tab === "sales" ? "" : "hidden"}>
          <h2 className="text-lg font-semibold mb-2">
            Linked Sales ({sales.length})
          </h2>
          <div className="rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Client</TableHead>
                  <TableHead>Qty</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <LinkedList
                  loading={loading}
                  rows={sales}
                  pageItems={pSales.pageItems}
                  colSpan={6}
                  emptyText="No sales linked to this dispatch."
                >
                  {(s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-mono text-xs">
                        {s.code || "—"}
                      </TableCell>
                      <TableCell>{s.date}</TableCell>
                      <TableCell className="font-medium">
                        {s.client_name}
                      </TableCell>
                      <TableCell>{s.quantity}</TableCell>
                      <TableCell>
                        {(s.total_amount || 0).toLocaleString()}
                      </TableCell>
                      <TableCell>{s.confirmation_status}</TableCell>
                    </TableRow>
                  )}
                </LinkedList>
              </TableBody>
            </Table>
          </div>
          <pSales.Pag />
        </section>

        <section className={tab === "returns" ? "" : "hidden"}>
          <h2 className="text-lg font-semibold mb-2">
            Linked Returns ({returns.length})
          </h2>
          <div className="rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>From</TableHead>
                  <TableHead>To</TableHead>
                  <TableHead>Qty</TableHead>
                  <TableHead>Reason</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <LinkedList
                  loading={loading}
                  rows={returns}
                  pageItems={pReturns.pageItems}
                  colSpan={5}
                  emptyText="No returns linked to this dispatch."
                >
                  {(r) => (
                    <TableRow key={r.id}>
                      <TableCell>{r.date}</TableCell>
                      <TableCell>
                        {r.from_name} ({r.from_type})
                      </TableCell>
                      <TableCell>
                        {r.to_name} ({r.to_type})
                      </TableCell>
                      <TableCell>{r.quantity}</TableCell>
                      <TableCell className="max-w-xs">{r.reason}</TableCell>
                    </TableRow>
                  )}
                </LinkedList>
              </TableBody>
            </Table>
          </div>
          <pReturns.Pag />
        </section>

        <section className={tab === "disputes" ? "" : "hidden"}>
          <h2 className="text-lg font-semibold mb-2">
            Linked Disputes ({disputes.length})
          </h2>
          <div className="rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Party</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <LinkedList
                  loading={loading}
                  rows={disputes}
                  pageItems={pDisputes.pageItems}
                  colSpan={5}
                  emptyText="No disputes linked to this dispatch."
                >
                  {(dp) => (
                    <TableRow key={dp.id}>
                      <TableCell className="font-mono text-xs">
                        {dp.code || "—"}
                      </TableCell>
                      <TableCell>{dp.date}</TableCell>
                      <TableCell>
                        {dp.client_name || dp.distributor_name || "—"}
                      </TableCell>
                      <TableCell className="max-w-xs">{dp.reason}</TableCell>
                      <TableCell>{dp.status}</TableCell>
                    </TableRow>
                  )}
                </LinkedList>
              </TableBody>
            </Table>
          </div>
          <pDisputes.Pag />
        </section>

        <section className={tab === "reports" ? "" : "hidden"}>
          <h2 className="text-lg font-semibold mb-2">
            Linked Reports ({reports.length})
          </h2>
          <div className="rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Agent</TableHead>
                  <TableHead>Sales</TableHead>
                  <TableHead>Cash</TableHead>
                  <TableHead>Credit</TableHead>
                  <TableHead>Transfer</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <LinkedList
                  loading={loading}
                  rows={reports}
                  pageItems={pReports.pageItems}
                  colSpan={7}
                  emptyText="No reports linked to this dispatch."
                >
                  {(r) => (
                    <TableRow key={r.id}>
                      <TableCell>{r.report_date}</TableCell>
                      <TableCell className="font-medium">
                        {r.agent_name}
                      </TableCell>
                      <TableCell>{r.sales_count || 0}</TableCell>
                      <TableCell>{(r.total_cash || 0).toLocaleString()}</TableCell>
                      <TableCell>
                        {(r.total_credit || 0).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        {(r.total_transfer || 0).toLocaleString()}
                      </TableCell>
                      <TableCell>{r.status}</TableCell>
                    </TableRow>
                  )}
                </LinkedList>
              </TableBody>
            </Table>
          </div>
          <pReports.Pag />
        </section>

        <section className={tab === "groups" ? "" : "hidden"}>
          <h2 className="text-lg font-semibold mb-2">
            Linked Group Movements ({groupMovements.length})
          </h2>
          <div className="rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Manager</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead>Qty</TableHead>
                  <TableHead>Agents</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <LinkedList
                  loading={loading}
                  rows={groupMovements}
                  pageItems={pGroupMovements.pageItems}
                  colSpan={5}
                  emptyText="No group movements linked to this dispatch."
                >
                  {(g) => (
                    <TableRow key={g.id}>
                      <TableCell>{g.date}</TableCell>
                      <TableCell className="font-medium">
                        {g.manager_name}
                      </TableCell>
                      <TableCell>{g.product_name}</TableCell>
                      <TableCell>{g.quantity}</TableCell>
                      <TableCell className="max-w-xs">
                        {g.agent_names || "—"}
                      </TableCell>
                    </TableRow>
                  )}
                </LinkedList>
              </TableBody>
            </Table>
          </div>
          <pGroupMovements.Pag />
        </section>

        <section className={tab === "payments" ? "" : "hidden"}>
          <h2 className="text-lg font-semibold mb-2">
            Linked Payments ({payments.length})
          </h2>
          <div className="rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Client</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <LinkedList
                  loading={loading}
                  rows={payments}
                  pageItems={pPayments.pageItems}
                  colSpan={5}
                  emptyText="No payments linked to this dispatch."
                >
                  {(p) => (
                    <TableRow key={p.id}>
                      <TableCell>{p.date}</TableCell>
                      <TableCell className="font-medium">
                        {p.client_name}
                      </TableCell>
                      <TableCell className="text-right">
                        {(p.amount || 0).toLocaleString()}
                      </TableCell>
                      <TableCell>{p.method}</TableCell>
                      <TableCell>{p.status}</TableCell>
                    </TableRow>
                  )}
                </LinkedList>
              </TableBody>
            </Table>
          </div>
          <pPayments.Pag />
        </section>
      </div>
    </div>
  );
}