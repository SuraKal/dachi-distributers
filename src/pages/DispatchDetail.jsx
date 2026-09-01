import React, { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useParams, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import BackButton from "@/components/BackButton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import usePagination from "@/components/PaginationControls";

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
  const [d, setD] = useState(null);
  const [items, setItems] = useState([]);
  const [sales, setSales] = useState([]);
  const [returns, setReturns] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [reports, setReports] = useState([]);
  const [groupMovements, setGroupMovements] = useState([]);
  const [payments, setPayments] = useState([]);
  const [saleItems, setSaleItems] = useState([]);
  const [allReturnItems, setAllReturnItems] = useState([]);
  const [loading, setLoading] = useState(true);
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
      const [s, r, dis, rep, gt, cp] = await Promise.all([
        Promise.all([byId("Sale"), byCode("Sale")]),
        Promise.all([byId("Return"), byCode("Return")]),
        Promise.all([byId("Dispute"), byCode("Dispute")]),
        Promise.all([byId("DailyReport"), byCode("DailyReport")]),
        Promise.all([byId("GroupTransfer"), byCode("GroupTransfer")]),
        Promise.all([byId("ClientPayment"), byCode("ClientPayment")]),
      ]);
      const [saleItems, allReturnItems] = await Promise.all([
        base44.entities.SaleItem.list("-created_date", 500),
        base44.entities.Return.list("-created_date", 500),
      ]);
      setD(disp);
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
            r.product_id === it.product_id,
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
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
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
          <p className="text-xs text-muted-foreground">Sales Manager</p>
          <p className="font-medium">{d.manager_name || "—"}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Sales Agents</p>
          <p className="font-medium">{d.agent_names || "—"}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Payment</p>
          <p className="font-medium">
            {d.payment_method}
            {d.payment_method === "transfer" && d.transfer_reference
              ? ` · ${d.transfer_reference}`
              : ""}
          </p>
        </div>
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

      {d.note && (
        <p className="text-sm text-muted-foreground mb-6">Note: {d.note}</p>
      )}

      <div className="flex flex-wrap gap-2 mb-6">
        <Link to="/sales">
          <Button size="sm" variant="secondary">
            Record Sale
          </Button>
        </Link>
        <Link to="/returns">
          <Button size="sm" variant="secondary">
            Record Return
          </Button>
        </Link>
        <Link to="/disputes">
          <Button size="sm" variant="secondary">
            Open Dispute
          </Button>
        </Link>
        <Link to="/client-payments">
          <Button size="sm" variant="secondary">
            Record Payment
          </Button>
        </Link>
        <Link to="/group-movements">
          <Button size="sm" variant="secondary">
            Group Movement
          </Button>
        </Link>
      </div>

      <div className="grid gap-6">
        <section>
          <h2 className="text-lg font-semibold mb-2">
            Products & stock ledger ({ledger.length})
          </h2>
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
                </TableRow>
              </TableHeader>
              <TableBody>
                {ledger.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="text-center text-muted-foreground py-6"
                    >
                      No products on this dispatch.
                    </TableCell>
                  </TableRow>
                ) : (
                  ledger.map((it, i) => (
                    <TableRow key={i}>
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
                        {it.remaining || 0}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </section>

        <section>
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

        <section>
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

        <section>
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

        <section>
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
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <LinkedList
                  loading={loading}
                  rows={reports}
                  pageItems={pReports.pageItems}
                  colSpan={6}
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
                      <TableCell>{r.status}</TableCell>
                    </TableRow>
                  )}
                </LinkedList>
              </TableBody>
            </Table>
          </div>
          <pReports.Pag />
        </section>

        <section>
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

        <section>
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