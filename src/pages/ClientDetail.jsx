import React, { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import BackButton from "@/components/BackButton";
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
import { Flag } from "lucide-react";
import usePagination from "@/components/PaginationControls";
import { useAuth } from "@/lib/AuthContext";

const today = () => new Date().toISOString().slice(0, 10);
const genCode = (p) =>
  `${p}-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.random().toString(36).toUpperCase().slice(2, 6)}`;

export default function ClientDetail() {
  const { id } = useParams();
  const { toast } = useToast();
  const { user } = useAuth();
  const role = user?.role || "admin";
  const canFlagDispute = ["admin", "owner"].includes(role);
  const canSeePayments = ["admin", "owner"].includes(role);
  const [client, setClient] = useState(null);
  const [sales, setSales] = useState([]);
  const [payments, setPayments] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [flagOpen, setFlagOpen] = useState(false);
  const [flag, setFlag] = useState({ sale_id: "", reason: "", date: today() });
  const [saving, setSaving] = useState(false);
  const pSales = usePagination(sales);
  const pPayments = usePagination(payments);
  const pDisputes = usePagination(disputes);

  const load = async () => {
    setLoading(true);
    try {
      const [c, s, p, d] = await Promise.all([
        base44.entities.Client.get(id).catch(() => null),
        base44.entities.Sale.filter({ client_id: id }),
        base44.entities.ClientPayment.filter({ client_id: id }),
        base44.entities.Dispute.filter({ client_id: id }),
      ]);
      setClient(c);
      setSales(s.sort((a, b) => (b.date || "").localeCompare(a.date || "")));
      setPayments(p.sort((a, b) => (b.date || "").localeCompare(a.date || "")));
      setDisputes(d.sort((a, b) => (b.date || "").localeCompare(a.date || "")));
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
        sale_id: flag.sale_id || "",
        client_id: id,
        client_name: client?.name || "",
        reason: flag.reason,
        date: flag.date,
        status: "open",
      });
      if (flag.sale_id) {
        await base44.entities.Sale.update(flag.sale_id, {
          confirmation_status: "disputed",
        });
      }
      toast({ title: "Dispute flagged" });
      setFlagOpen(false);
      setFlag({ sale_id: "", reason: "", date: today() });
      await load();
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="p-8 text-muted-foreground">Loading…</div>;
  if (!client)
    return (
      <div className="p-8 text-muted-foreground">
        Client not found.{" "}
        <Link to="/clients" className="text-primary underline">
          Back
        </Link>
      </div>
    );

  return (
    <div>
      <BackButton label="Back" className="mb-4 -ml-1" />
      <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {client.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            {client.phone} · {client.type} · Credit limit{" "}
            {(client.credit_limit || 0).toLocaleString()} · Balance{" "}
            <b>{(client.balance || 0).toLocaleString()}</b>
          </p>
        </div>
        {canFlagDispute && (
          <Button
            variant="outline"
            onClick={() => setFlagOpen(true)}
            className="gap-2"
          >
            <Flag className="h-4 w-4" /> Flag Dispute
          </Button>
        )}
      </div>

      <h2 className="text-lg font-semibold mb-2">Sales History</h2>
      <div className="rounded-xl border bg-card mb-6 overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Items</TableHead>
              <TableHead>Total</TableHead>
              <TableHead>Credit</TableHead>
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
                  <TableCell>{r.product_name || "—"}</TableCell>
                  <TableCell>
                    {(r.total_amount || 0).toLocaleString()}
                  </TableCell>
                  <TableCell>
                    {(r.credit_amount || 0).toLocaleString()}
                  </TableCell>
                  <TableCell>{r.confirmation_status}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <pSales.Pag />

      {/* Payment history is admin/owner only — sales roles record payments on the
          Client Payments page and must not see collection history here. */}
      {canSeePayments && (
        <>
          <h2 className="text-lg font-semibold mb-2">Payments</h2>
          <div className="rounded-xl border bg-card mb-6 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="text-center text-muted-foreground py-6"
                    >
                      No payments.
                    </TableCell>
                  </TableRow>
                ) : (
                  pPayments.pageItems.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell>{r.date}</TableCell>
                      <TableCell>{(r.amount || 0).toLocaleString()}</TableCell>
                      <TableCell>{r.method}</TableCell>
                      <TableCell>{r.status}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <pPayments.Pag />
        </>
      )}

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
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Flag Dispute — {client.name}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-1.5">
              <Label>Related Sale (optional)</Label>
              <select
                className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                value={flag.sale_id}
                onChange={(e) => setFlag({ ...flag, sale_id: e.target.value })}
              >
                <option value="">No specific sale</option>
                {sales.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.date} — {s.product_name || "sale"}
                  </option>
                ))}
              </select>
            </div>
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
