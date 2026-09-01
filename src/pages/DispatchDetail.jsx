import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useParams, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ArrowLeft } from "lucide-react";
import usePagination from "@/components/PaginationControls";

const statusColor = {
  pending: "bg-amber-100 text-amber-800",
  accepted: "bg-blue-100 text-blue-800",
  rejected: "bg-red-100 text-red-800",
  completed: "bg-emerald-100 text-emerald-800",
};

export default function DispatchDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const role = user?.role || "admin";
  const isAgent = role === "sales_agent";
  const { toast } = useToast();
  const [d, setD] = useState(null);
  const [sales, setSales] = useState([]);
  const [returns, setReturns] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);
  const pSales = usePagination(sales);
  const pReturns = usePagination(returns);
  const pDisputes = usePagination(disputes);

  const load = async () => {
    setLoading(true);
    try {
      const [disp, s, r, dis] = await Promise.all([
        base44.entities.Dispatch.get(id),
        base44.entities.Sale.filter({ dispatch_id: id }),
        base44.entities.Return.filter({ dispatch_id: id }),
        base44.entities.Dispute.filter({ dispatch_id: id }),
      ]);
      setD(disp);
      setSales(s);
      setReturns(r);
      setDisputes(dis);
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
    (isAgent
      ? d.to_user_id === user.id ||
        (d.agent_ids || "").split(",").includes(user.id)
      : true);
  const canComplete = d && d.status === "accepted" && !isAgent;

  const sold = sales.reduce((a, s) => a + (s.quantity || 0), 0);
  const returned = returns.reduce((a, r) => a + (r.quantity || 0), 0);
  const remaining = d ? (d.quantity || 0) - sold - returned : 0;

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
      <Link
        to="/dispatch"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4"
      >
        <ArrowLeft className="h-4 w-4" /> Back to dispatches
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {d.code || "Dispatch"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {d.product_name} · {d.quantity} {d.unit || ""} dispatched on{" "}
            {d.date}
          </p>
        </div>
        <span
          className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${statusColor[d.status] || ""}`}
        >
          {d.status}
        </span>
      </div>

      <div className="flex flex-wrap gap-2 mb-6">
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
          <Button size="sm" onClick={() => setStatus("completed")}>
            Mark Completed
          </Button>
        )}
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
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">From</p>
          <p className="font-medium">
            {d.from_name} ({d.from_type})
          </p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">To</p>
          <p className="font-medium">
            {d.is_group
              ? `Group: ${d.agent_names}`
              : `${d.to_name} (${d.to_type})`}
          </p>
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
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Stock tracked</p>
          <p className="font-medium">
            {remaining} remaining (of {d.quantity})
          </p>
        </div>
      </div>

      {d.note && (
        <p className="text-sm text-muted-foreground mb-6">Note: {d.note}</p>
      )}

      <div className="grid gap-6">
        <section>
          <h2 className="text-lg font-semibold mb-2">
            Linked Sales ({sales.length})
          </h2>
          <div className="rounded-xl border bg-card overflow-x-auto">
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
                {sales.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="text-center text-muted-foreground py-6"
                    >
                      No sales linked to this dispatch.
                    </TableCell>
                  </TableRow>
                ) : (
                  pSales.pageItems.map((s) => (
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
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <pSales.Pag />
        </section>

        <section>
          <h2 className="text-lg font-semibold mb-2">
            Linked Returns ({returns.length})
          </h2>
          <div className="rounded-xl border bg-card overflow-x-auto">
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
                {returns.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="text-center text-muted-foreground py-6"
                    >
                      No returns linked to this dispatch.
                    </TableCell>
                  </TableRow>
                ) : (
                  pReturns.pageItems.map((r) => (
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
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <pReturns.Pag />
        </section>

        <section>
          <h2 className="text-lg font-semibold mb-2">
            Linked Disputes ({disputes.length})
          </h2>
          <div className="rounded-xl border bg-card overflow-x-auto">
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
                {disputes.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="text-center text-muted-foreground py-6"
                    >
                      No disputes linked to this dispatch.
                    </TableCell>
                  </TableRow>
                ) : (
                  pDisputes.pageItems.map((dp) => (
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
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <pDisputes.Pag />
        </section>
      </div>
    </div>
  );
}
