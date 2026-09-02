import React, { useState, useEffect, useMemo } from "react";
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
import ProofInput from "@/components/ProofInput";
import { Plus, ExternalLink, Eye } from "lucide-react";
import usePagination, {
  matchesQuery,
} from "@/components/PaginationControls";
import SearchInput from "@/components/SearchInput";
import FilterSelect from "@/components/FilterSelect";
import RowActions from "@/components/RowActions";
import BackButton from "@/components/BackButton";
import { useAuth } from "@/lib/AuthContext";

const today = () => new Date().toISOString().slice(0, 10);

export default function SupplierPayments() {
  const { user } = useAuth();
  const myName = user?.full_name || user?.phone;
  const { toast } = useToast();
  const [rows, setRows] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    supplier_id: "",
    amount: 0,
    method: "cash",
    reference_number: "",
    proof_url: "",
    note: "",
    date: today(),
  });
  const [query, setQuery] = useState("");
  const [methodFilter, setMethodFilter] = useState("");
  const [supplierFilter, setSupplierFilter] = useState("");
  const [viewing, setViewing] = useState(null);
  const filtered = useMemo(
    () =>
      rows.filter((r) =>
        matchesQuery(
          r,
          ["supplier_name", "method", "reference_number", "note", "date"],
          query,
          { method: methodFilter, supplier_id: supplierFilter },
        ),
      ),
    [rows, query, methodFilter, supplierFilter],
  );
  const { pageItems, Pag } = usePagination(filtered);

  const load = async () => {
    setLoading(true);
    const [p, s] = await Promise.all([
      base44.entities.SupplierPayment.list("-created_date", 200),
      base44.entities.Supplier.list(),
    ]);
    setRows(p);
    setSuppliers(s);
    setLoading(false);
  };
  useEffect(() => {
    load();
  }, []);

  const save = async () => {
    if (!form.supplier_id) {
      toast({ title: "Select a supplier", variant: "destructive" });
      return;
    }
    if (Number(form.amount) <= 0) {
      toast({ title: "Enter an amount", variant: "destructive" });
      return;
    }
    if (form.method === "transfer" && !form.reference_number) {
      toast({
        title: "Transfer requires a transaction reference",
        variant: "destructive",
      });
      return;
    }
    setSaving(true);
    try {
      const supplier = suppliers.find((s) => s.id === form.supplier_id);
      const payment = await base44.entities.SupplierPayment.create({
        supplier_id: form.supplier_id,
        supplier_name: supplier?.name || "",
        amount: Number(form.amount),
        method: form.method,
        reference_number: form.reference_number,
        proof_url: form.proof_url,
        note: form.note,
        date: form.date,
      });
      // reduce supplier payable balance
      await base44.entities.Supplier.update(supplier.id, {
        payable_balance: Math.max(
          0,
          (supplier.payable_balance || 0) - Number(form.amount),
        ),
      });
      // mirror the payment in the supplier payable history
      const refParts = [`Payment #${payment.id}`];
      if (form.reference_number) refParts.push(form.reference_number);
      await base44.entities.SupplierPayableAdjustment.create({
        supplier_id: form.supplier_id,
        supplier_name: supplier?.name || "",
        amount_change: -Number(form.amount),
        reason: "payment",
        reference: refParts.join(" "),
        document_url: form.proof_url,
        date: form.date,
        created_by_name: myName,
      });
      toast({ title: "Payment recorded" });
      setOpen(false);
      setForm({
        supplier_id: "",
        amount: 0,
        method: "cash",
        reference_number: "",
        proof_url: "",
        note: "",
        date: today(),
      });
      await load();
    } finally {
      setSaving(false);
    }
  };

  const openView = (row) => setViewing(row);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <div className="flex items-center gap-3">
          <BackButton />
          <h1 className="text-2xl font-semibold tracking-tight">
            Supplier Payments
          </h1>
        </div>
        <Button onClick={() => setOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" /> Record Payment
        </Button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2 sm:gap-3">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search by supplier, reference, method…"
          noMargin
        />
        <FilterSelect
          label="Method"
          value={methodFilter}
          onChange={setMethodFilter}
          options={[
            { value: "cash", label: "Cash" },
            { value: "transfer", label: "Transfer" },
          ]}
        />
        <FilterSelect
          label="Supplier"
          value={supplierFilter}
          onChange={setSupplierFilter}
          options={suppliers.map((s) => ({ value: s.id, label: s.name }))}
        />
      </div>

      <div className="rounded-xl border bg-card overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Supplier</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Method</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="text-center text-muted-foreground py-8"
                >
                  Loading…
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="text-center text-muted-foreground py-8"
                >
                  No payments recorded.
                </TableCell>
              </TableRow>
            ) : filtered.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="text-center text-muted-foreground py-8"
                >
                  No results for "{query}".
                </TableCell>
              </TableRow>
            ) : (
              pageItems.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{r.date}</TableCell>
                  <TableCell className="font-medium">
                    {r.supplier_name}
                  </TableCell>
                  <TableCell>{(r.amount || 0).toLocaleString()}</TableCell>
                  <TableCell>{r.method}</TableCell>
                  <TableCell className="text-right">
                    <RowActions
                      items={[
                        {
                          label: "View details",
                          icon: <Eye className="h-4 w-4" />,
                          onClick: () => openView(r),
                        },
                      ]}
                    />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Pag />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Record Supplier Payment</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2 max-h-[60vh] overflow-y-auto">
            <div className="grid gap-1.5">
              <Label>Supplier</Label>
              <select
                className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                value={form.supplier_id}
                onChange={(e) =>
                  setForm({ ...form, supplier_id: e.target.value })
                }
              >
                <option value="">Select supplier</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (payable:{" "}
                    {(s.payable_balance || 0).toLocaleString()})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label>Amount</Label>
                <Input
                  type="number"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Method</Label>
                <select
                  className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                  value={form.method}
                  onChange={(e) => setForm({ ...form, method: e.target.value })}
                >
                  <option value="cash">Cash</option>
                  <option value="transfer">Transfer</option>
                </select>
              </div>
            </div>
            {form.method === "transfer" && (
              <div className="grid gap-1.5">
                <Label>Transaction Reference Number *</Label>
                <Input
                  value={form.reference_number}
                  onChange={(e) =>
                    setForm({ ...form, reference_number: e.target.value })
                  }
                  placeholder="Bank txn number"
                />
              </div>
            )}
            <ProofInput
              label="Payment Proof (receipt / transfer slip — link or file)"
              value={form.proof_url}
              onChange={(url) => setForm({ ...form, proof_url: url })}
            />
            <div className="grid gap-1.5">
              <Label>Note</Label>
              <Input
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                placeholder="What this payment covers"
              />
            </div>
            <div className="grid gap-1.5">
              <Label>Date</Label>
              <Input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button onClick={save} disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!viewing} onOpenChange={(v) => { if (!v) setViewing(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Payment Details</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-1.5">
              <Label className="text-muted-foreground">Reference</Label>
              <span>{viewing?.reference_number || "—"}</span>
            </div>
            <div className="grid gap-1.5">
              <Label className="text-muted-foreground">Note</Label>
              <span>{viewing?.note || "—"}</span>
            </div>
            <div className="grid gap-1.5">
              <Label className="text-muted-foreground">Proof</Label>
              {viewing?.proof_url ? (
                <Button variant="ghost" size="sm" className="w-fit gap-2" asChild>
                  <a href={viewing.proof_url} target="_blank" rel="noreferrer">
                    <ExternalLink className="h-4 w-4" /> Open proof
                  </a>
                </Button>
              ) : (
                <span>—</span>
              )}
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Close</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
