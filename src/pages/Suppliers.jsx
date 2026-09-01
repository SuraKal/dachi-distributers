import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import EntityManager from "@/components/EntityManager";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import ProofInput from "@/components/ProofInput";
import { Wallet, History, ExternalLink, Download } from "lucide-react";

const today = () => new Date().toISOString().slice(0, 10);

const reasons = [
  "purchase",
  "payment",
  "credit_note",
  "correction",
  "opening_balance",
  "other",
];

export default function Suppliers() {
  const { user } = useAuth();
  const me = user?.full_name || user?.phone;
  const { toast } = useToast();

  const [adjSupplier, setAdjSupplier] = useState(null);
  const [adjOpen, setAdjOpen] = useState(false);
  const [adj, setAdj] = useState({
    amount_change: 0,
    reason: "purchase",
    reference: "",
    document_url: "",
    date: today(),
  });
  const [adjSaving, setAdjSaving] = useState(false);

  const [histOpen, setHistOpen] = useState(false);
  const [histSupplier, setHistSupplier] = useState(null);
  const [hist, setHist] = useState([]);

  const openAdjust = (s) => {
    setAdjSupplier(s);
    setAdj({
      amount_change: 0,
      reason: "purchase",
      reference: "",
      document_url: "",
      date: today(),
    });
    setAdjOpen(true);
  };

  const saveAdjust = async (reload) => {
    setAdjSaving(true);
    try {
      const change = Number(adj.amount_change);
      await base44.entities.Supplier.update(adjSupplier.id, {
        payable_balance: Math.max(
          0,
          (adjSupplier.payable_balance || 0) + change,
        ),
      });
      await base44.entities.SupplierPayableAdjustment.create({
        supplier_id: adjSupplier.id,
        supplier_name: adjSupplier.name,
        amount_change: change,
        reason: adj.reason,
        reference: adj.reference,
        document_url: adj.document_url,
        date: adj.date,
        created_by_name: me,
      });
      toast({ title: "Payable adjusted" });
      setAdjOpen(false);
      await reload();
    } finally {
      setAdjSaving(false);
    }
  };

  const openHistory = async (s) => {
    setHistSupplier(s);
    const all = await base44.entities.SupplierPayableAdjustment.filter({
      supplier_id: s.id,
    });
    setHist(all.sort((a, b) => (b.date || "").localeCompare(a.date || "")));
    setHistOpen(true);
  };

  return (
    <div>
      <EntityManager
        title="Supplier"
        entityName="Supplier"
        columns={[
          { key: "name", label: "Name" },
          { key: "phone", label: "Phone" },
          {
            key: "premium",
            label: "Premium",
            render: (r) => (r.premium ? "Yes" : "No"),
          },
          {
            key: "payable_balance",
            label: "Payable Balance",
            render: (r) => `${(r.payable_balance || 0).toLocaleString()}`,
          },
        ]}
        formFields={[
          { key: "name", label: "Name", type: "text" },
          { key: "phone", label: "Phone", type: "text" },
          { key: "premium", label: "Premium Flag", type: "boolean" },
        ]}
        filters={[
          {
            key: "premium",
            label: "Premium",
            options: [
              { value: "true", label: "Yes" },
              { value: "false", label: "No" },
            ],
          },
        ]}
        rowActions={[
          {
            key: "adjust",
            icon: <Wallet className="h-4 w-4" />,
            title: "Adjust payable",
            onClick: openAdjust,
          },
          {
            key: "history",
            icon: <History className="h-4 w-4" />,
            title: "History",
            onClick: openHistory,
          },
        ]}
        extraDialogs={({ reload }) => (
          <>
            <Dialog open={adjOpen} onOpenChange={setAdjOpen}>
              <DialogContent className="max-w-xl">
                <DialogHeader>
                  <DialogTitle>Adjust Payable — {adjSupplier?.name}</DialogTitle>
                </DialogHeader>
                <div className="grid gap-4 py-2">
                  <p className="text-sm text-muted-foreground">
                    Current payable:{" "}
                    <b>{(adjSupplier?.payable_balance || 0).toLocaleString()}</b>
                  </p>
                  <div className="grid gap-1.5">
                    <Label>Amount Change (+/-)</Label>
                    <Input
                      type="number"
                      value={adj.amount_change}
                      onChange={(e) =>
                        setAdj({
                          ...adj,
                          amount_change: Number(e.target.value),
                        })
                      }
                      placeholder="e.g. 50000 or -20000"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label>Reason</Label>
                    <select
                      className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                      value={adj.reason}
                      onChange={(e) =>
                        setAdj({ ...adj, reason: e.target.value })
                      }
                    >
                      {reasons.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>
            <div className="grid gap-1.5">
                    <Label>Reference / Note</Label>
                    <Input
                      value={adj.reference}
                      onChange={(e) =>
                        setAdj({ ...adj, reference: e.target.value })
                      }
                      placeholder="Invoice no., reason details"
                    />
                  </div>
                  <ProofInput
                    label="Document (invoice / note / receipt — link or file)"
                    value={adj.document_url}
                    onChange={(url) => setAdj({ ...adj, document_url: url })}
                  />
                  <div className="grid gap-1.5">
                    <Label>Date</Label>
                    <Input
                      type="date"
                      value={adj.date}
                      onChange={(e) => setAdj({ ...adj, date: e.target.value })}
                    />
                  </div>
                </div>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button variant="outline">Cancel</Button>
                  </DialogClose>
                  <Button onClick={() => saveAdjust(reload)} disabled={adjSaving}>
                    {adjSaving ? "Saving…" : "Save Adjustment"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <Dialog open={histOpen} onOpenChange={setHistOpen}>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>
                    Payable History — {histSupplier?.name}
                  </DialogTitle>
                </DialogHeader>
                <div className="max-h-[60vh] overflow-y-auto overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Change</TableHead>
                        <TableHead>Reason</TableHead>
                        <TableHead>Reference</TableHead>
                        <TableHead>Document</TableHead>
                        <TableHead>By</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {hist.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={6}
                            className="text-center text-muted-foreground py-6"
                          >
                            No adjustments yet.
                          </TableCell>
                        </TableRow>
                      ) : (
                        hist.map((h) => (
                          <TableRow key={h.id}>
                            <TableCell>{h.date}</TableCell>
                            <TableCell
                              className={
                                h.amount_change >= 0
                                  ? "text-emerald-600"
                                  : "text-red-600"
                              }
                            >
                              {(h.amount_change >= 0 ? "+" : "")}
                              {h.amount_change.toLocaleString()}
                            </TableCell>
                            <TableCell>{h.reason}</TableCell>
                            <TableCell className="max-w-xs">
                              {h.reference || "—"}
                            </TableCell>
                            <TableCell>
                              {h.document_url ? (
                                <div className="flex items-center gap-1">
                                  <a
                                    href={h.document_url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 text-xs text-primary underline"
                                  >
                                    <ExternalLink className="h-3 w-3" /> view
                                  </a>
                                  <a
                                    href={h.document_url}
                                    download
                                    className="inline-flex items-center gap-1 rounded p-1 text-xs text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                                    title="Download document"
                                  >
                                    <Download className="h-3 w-3" />
                                  </a>
                                </div>
                              ) : (
                                "—"
                              )}
                            </TableCell>
                            <TableCell>{h.created_by_name || "—"}</TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button variant="outline">Close</Button>
                  </DialogClose>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </>
        )}
      />
    </div>
  );
}