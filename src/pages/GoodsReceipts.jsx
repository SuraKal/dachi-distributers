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
import { Plus, ExternalLink } from "lucide-react";
import usePagination, {
  matchesQuery,
} from "@/components/PaginationControls";
import SearchInput from "@/components/SearchInput";
import FilterSelect from "@/components/FilterSelect";
import BackButton from "@/components/BackButton";

const today = () => new Date().toISOString().slice(0, 10);

export default function GoodsReceipts() {
  const { toast } = useToast();
  const [rows, setRows] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    supplier_id: "",
    product_id: "",
    quantity: 0,
    unit_cost: 0,
    cash_amount: 0,
    credit_amount: 0,
    transfer_amount: 0,
    transfer_reference: "",
    evidence_url: "",
    date: today(),
  });
  const [query, setQuery] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("");
  const filtered = useMemo(() => {
    let list = rows.filter((r) =>
      matchesQuery(
        r,
        ["supplier_name", "product_name", "transfer_reference", "date"],
        query,
      ),
    );
    if (paymentFilter) {
      list = list.filter((r) => (r[`${paymentFilter}_amount`] || 0) > 0);
    }
    return list;
  }, [rows, query, paymentFilter]);
  const { pageItems, Pag } = usePagination(filtered);

  const load = async () => {
    setLoading(true);
    const [r, s, p] = await Promise.all([
      base44.entities.GoodsReceipt.list("-created_date", 200),
      base44.entities.Supplier.list(),
      base44.entities.Product.list(),
    ]);
    setRows(r);
    setSuppliers(s);
    setProducts(p);
    setLoading(false);
  };
  useEffect(() => {
    load();
  }, []);

  const save = async () => {
    if (!form.supplier_id || !form.product_id) {
      toast({ title: "Select supplier and product", variant: "destructive" });
      return;
    }
    if (Number(form.transfer_amount) > 0 && !form.transfer_reference) {
      toast({
        title: "Transfer requires a transaction number",
        variant: "destructive",
      });
      return;
    }
    setSaving(true);
    try {
      const supplier = suppliers.find((s) => s.id === form.supplier_id);
      const product = products.find((p) => p.id === form.product_id);
      await base44.entities.GoodsReceipt.create({
        supplier_id: form.supplier_id,
        product_id: form.product_id,
        supplier_name: supplier?.name || "",
        product_name: product?.name || "",
        quantity: Number(form.quantity),
        unit_cost: Number(form.unit_cost),
        cash_amount: Number(form.cash_amount),
        credit_amount: Number(form.credit_amount),
        transfer_amount: Number(form.transfer_amount),
        transfer_reference: form.transfer_reference,
        evidence_url: form.evidence_url,
        date: form.date,
      });
      await base44.entities.Product.update(product.id, {
        stock_quantity: (product.stock_quantity || 0) + Number(form.quantity),
      });
      if (Number(form.credit_amount) > 0) {
        await base44.entities.Supplier.update(supplier.id, {
          payable_balance:
            (supplier.payable_balance || 0) + Number(form.credit_amount),
        });
      }
      toast({ title: "Receipt recorded" });
      setOpen(false);
      setForm({
        supplier_id: "",
        product_id: "",
        quantity: 0,
        unit_cost: 0,
        cash_amount: 0,
        credit_amount: 0,
        transfer_amount: 0,
        transfer_reference: "",
        evidence_url: "",
        date: today(),
      });
      await load();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <div className="flex items-center gap-3">
          <BackButton />
          <h1 className="text-2xl font-semibold tracking-tight">
            Goods Receipts
          </h1>
        </div>
        <Button onClick={() => setOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" /> Record Receipt
        </Button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2 sm:gap-3">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search by supplier, product, reference…"
          noMargin
        />
        <FilterSelect
          label="Payment"
          value={paymentFilter}
          onChange={setPaymentFilter}
          options={[
            { value: "cash", label: "Cash" },
            { value: "credit", label: "Credit" },
            { value: "transfer", label: "Transfer" },
          ]}
        />
      </div>

      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Supplier</TableHead>
              <TableHead>Product</TableHead>
              <TableHead>Qty</TableHead>
              <TableHead>Unit Cost</TableHead>
              <TableHead>Cash</TableHead>
              <TableHead>Credit</TableHead>
              <TableHead>Transfer</TableHead>
              <TableHead>Ref</TableHead>
              <TableHead>Evidence</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell
                  colSpan={10}
                  className="text-center text-muted-foreground py-8"
                >
                  Loading…
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={10}
                  className="text-center text-muted-foreground py-8"
                >
                  No receipts recorded.
                </TableCell>
              </TableRow>
            ) : filtered.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={10}
                  className="text-center text-muted-foreground py-8"
                >
                  No results for "{query}".
                </TableCell>
              </TableRow>
            ) : (
              pageItems.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{r.date}</TableCell>
                  <TableCell>{r.supplier_name}</TableCell>
                  <TableCell>{r.product_name}</TableCell>
                  <TableCell>{r.quantity}</TableCell>
                  <TableCell>{(r.unit_cost || 0).toLocaleString()}</TableCell>
                  <TableCell>{(r.cash_amount || 0).toLocaleString()}</TableCell>
                  <TableCell>
                    {(r.credit_amount || 0).toLocaleString()}
                  </TableCell>
                  <TableCell>
                    {(r.transfer_amount || 0).toLocaleString()}
                  </TableCell>
                  <TableCell>{r.transfer_reference || "—"}</TableCell>
                  <TableCell>
                    {r.evidence_url ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        asChild
                      >
                        <a
                          href={r.evidence_url}
                          target="_blank"
                          rel="noreferrer"
                          title="View evidence"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      </Button>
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

      <Pag />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Record Goods Receipt</DialogTitle>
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
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label>Product</Label>
              <select
                className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                value={form.product_id}
                onChange={(e) =>
                  setForm({ ...form, product_id: e.target.value })
                }
              >
                <option value="">Select product</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label>Quantity</Label>
                <Input
                  type="number"
                  value={form.quantity}
                  onChange={(e) =>
                    setForm({ ...form, quantity: Number(e.target.value) })
                  }
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Unit Cost</Label>
                <Input
                  type="number"
                  value={form.unit_cost}
                  onChange={(e) =>
                    setForm({ ...form, unit_cost: Number(e.target.value) })
                  }
                />
              </div>
            </div>
            <div className="rounded-lg border p-3 bg-muted/40">
              <p className="text-sm font-medium mb-3">Payment Split</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="grid gap-1.5">
                  <Label className="text-xs">Cash</Label>
                  <Input
                    type="number"
                    value={form.cash_amount}
                    onChange={(e) =>
                      setForm({ ...form, cash_amount: Number(e.target.value) })
                    }
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label className="text-xs">Credit</Label>
                  <Input
                    type="number"
                    value={form.credit_amount}
                    onChange={(e) =>
                      setForm({ ...form, credit_amount: Number(e.target.value) })
                    }
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label className="text-xs">Transfer</Label>
                  <Input
                    type="number"
                    value={form.transfer_amount}
                    onChange={(e) =>
                      setForm({ ...form, transfer_amount: Number(e.target.value) })
                    }
                  />
                </div>
              </div>
              {Number(form.transfer_amount) > 0 && (
                <div className="grid gap-1.5 mt-3">
                  <Label className="text-xs">
                    Transfer Transaction Number *
                  </Label>
                  <Input
                    value={form.transfer_reference}
                    onChange={(e) =>
                      setForm({ ...form, transfer_reference: e.target.value })
                    }
                    placeholder="Bank / mobile money txn number"
                  />
                </div>
              )}
            </div>
            <ProofInput
              label="Evidence (delivery note / invoice / receipt — link or file)"
              value={form.evidence_url}
              onChange={(url) => setForm({ ...form, evidence_url: url })}
            />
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
    </div>
  );
}
