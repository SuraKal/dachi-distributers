import React, { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ArrowLeft, Flag } from "lucide-react";
import usePagination from "@/components/PaginationControls";

const today = () => new Date().toISOString().slice(0, 10);
const genCode = (p) =>
  `${p}-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.random().toString(36).toUpperCase().slice(2, 6)}`;

export default function DistributorDetail() {
  const { id } = useParams();
  const { toast } = useToast();
  const [dist, setDist] = useState(null);
  const [sales, setSales] = useState([]);
  const [returns, setReturns] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [flagOpen, setFlagOpen] = useState(false);
  const [flag, setFlag] = useState({ reason: "", date: today() });
  const [saving, setSaving] = useState(false);
  const pSales = usePagination(sales);
  const pReturns = usePagination(returns);
  const pDisputes = usePagination(disputes);

  const load = async () => {
    setLoading(true);
    try {
      const [d, allSales, allReturns, allDisputes] = await Promise.all([
        base44.entities.IndividualDistributor.get(id).catch(() => null),
        base44.entities.Sale.list("-created_date", 500),
        base44.entities.Return.list("-created_date", 500),
        base44.entities.Dispute.filter({ distributor_id: id }),
      ]);
      setDist(d);
      if (d) {
        setSales(
          allSales
            .filter(
              (s) =>
                s.seller_type === "individual_distributor" &&
                s.seller_name === d.name,
            )
            .sort((a, b) => (b.date || "").localeCompare(a.date || "")),
        );
        setReturns(
          allReturns
            .filter((r) => r.from_name === d.name)
            .sort((a, b) => (b.date || "").localeCompare(a.date || "")),
        );
      }
      setDisputes(
        allDisputes.sort((a, b) => (b.date || "").localeCompare(a.date || "")),
      );
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, [id]);

  const submitFlag = async () => {
    if (!flag.reason) {
      toast({ title: "Enter a reason", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      await base44.entities.Dispute.create({
        code: genCode("DSP"),
        distributor_id: id,
        distributor_name: dist?.name || "",
        reason: flag.reason,
        date: flag.date,
        status: "open",
      });
      toast({ title: "Dispute flagged" });
      setFlagOpen(false);
      setFlag({ reason: "", date: today() });
      await load();
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="p-8 text-muted-foreground">Loading…</div>;
  if (!dist)
    return (
      <div className="p-8 text-muted-foreground">
        Distributor not found.{" "}
        <Link to="/individual-distributors" className="text-primary underline">
          Back
        </Link>
      </div>
    );

  return (
    <div>
      <Link
        to="/individual-distributors"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-4"
      >
        <ArrowLeft className="h-4 w-4" /> Back to distributors
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{dist.name}</h1>
          <p className="text-sm text-muted-foreground">
            {dist.phone} · {dist.address} · Credit limit{" "}
            {(dist.credit_limit || 0).toLocaleString()} · Balance{" "}
            <b>{(dist.balance || 0).toLocaleString()}</b>
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => setFlagOpen(true)}
          className="gap-2"
        >
          <Flag className="h-4 w-4" /> Flag Dispute
        </Button>
      </div>

      <h2 className="text-lg font-semibold mb-2">Sales History</h2>
      <div className="rounded-xl border bg-card mb-6 overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Client</TableHead>
              <TableHead>Items</TableHead>
              <TableHead>Total</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sales.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="text-center text-muted-foreground py-6"
                >
                  No sales.
                </TableCell>
              </TableRow>
            ) : (
              pSales.pageItems.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{r.date}</TableCell>
                  <TableCell>{r.client_name}</TableCell>
                  <TableCell>{r.product_name || "—"}</TableCell>
                  <TableCell>
                    {(r.total_amount || 0).toLocaleString()}
                  </TableCell>
                  <TableCell>{r.confirmation_status}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <pSales.Pag />

      <h2 className="text-lg font-semibold mb-2">Returns</h2>
      <div className="rounded-xl border bg-card mb-6 overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Product</TableHead>
              <TableHead>Qty</TableHead>
              <TableHead>Reason</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {returns.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={4}
                  className="text-center text-muted-foreground py-6"
                >
                  No returns.
                </TableCell>
              </TableRow>
            ) : (
              pReturns.pageItems.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{r.date}</TableCell>
                  <TableCell>{r.product_name}</TableCell>
                  <TableCell>{r.quantity}</TableCell>
                  <TableCell className="max-w-xs">{r.reason}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <pReturns.Pag />

      <h2 className="text-lg font-semibold mb-2">Disputes</h2>
      <div className="rounded-xl border bg-card overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Resolution</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {disputes.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={4}
                  className="text-center text-muted-foreground py-6"
                >
                  No disputes.
                </TableCell>
              </TableRow>
            ) : (
              pDisputes.pageItems.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{r.date}</TableCell>
                  <TableCell className="max-w-xs">{r.reason}</TableCell>
                  <TableCell>{r.status}</TableCell>
                  <TableCell className="max-w-xs">
                    {r.resolution || "—"}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <pDisputes.Pag />

      <Dialog open={flagOpen} onOpenChange={setFlagOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Flag Dispute — {dist.name}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-1.5">
              <Label>Reason</Label>
              <Input
                value={flag.reason}
                onChange={(e) => setFlag({ ...flag, reason: e.target.value })}
              />
            </div>
            <div className="grid gap-1.5">
              <Label>Date</Label>
              <Input
                type="date"
                value={flag.date}
                onChange={(e) => setFlag({ ...flag, date: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button onClick={submitFlag} disabled={saving}>
              {saving ? "Saving…" : "Flag Dispute"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
