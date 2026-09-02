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
import RowActions from "@/components/RowActions";
import { Plus, ExternalLink, Trash2, Eye } from "lucide-react";
import usePagination, {
  matchesQuery,
} from "@/components/PaginationControls";
import SearchInput from "@/components/SearchInput";
import FilterSelect from "@/components/FilterSelect";
import BackButton from "@/components/BackButton";

const today = () => new Date().toISOString().slice(0, 10);
const emptyForm = () => ({
  supplier_id: "",
  cash_amount: 0,
  credit_amount: 0,
  transfer_amount: 0,
  transfer_reference: "",
  evidence_url: "",
  date: today(),
  items: [],
});

export default function GoodsReceipts() {
  const { toast } = useToast();
  const [rows, setRows] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [viewReceipt, setViewReceipt] = useState(null);
  const [viewItems, setViewItems] = useState([]);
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

  const addItem = () =>
    setForm((f) => ({
      ...f,
      items: [...f.items, { product_id: "", quantity: 1, unit_cost: 0 }],
    }));
  const updateItem = (i, patch) =>
    setForm((f) => ({
      ...f,
      items: f.items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)),
    }));
  const removeItem = (i) =>
    setForm((f) => ({ ...f, items: f.items.filter((_, idx) => idx !== i) }));
  const onProductPick = (i, pid) => {
    const p = products.find((x) => x.id === pid);
    updateItem(i, { product_id: pid, unit_cost: p?.acquisition_cost || 0 });
  };

  const openItems = async (r) => {
    setViewReceipt(r);
    setViewItems(
      await base44.entities.GoodsReceiptItem.filter({
        goods_receipt_id: r.id,
      }),
    );
  };

  const save = async () => {
    if (!form.supplier_id) {
      toast({ title: "Select a supplier", variant: "destructive" });
      return;
    }
    if (!form.items.length) {
      toast({ title: "Add at least one product", variant: "destructive" });
      return;
    }
    if (form.items.some((it) => !it.product_id)) {
      toast({ title: "Every line needs a product", variant: "destructive" });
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
      const totalQty = form.items.reduce(
        (s, it) => s + Number(it.quantity || 0),
        0,
      );
      const names = form.items
        .map((it) => products.find((p) => p.id === it.product_id)?.name)
        .filter(Boolean);

      const receipt = await base44.entities.GoodsReceipt.create({
        supplier_id: form.supplier_id,
        supplier_name: supplier?.name || "",
        product_id: form.items[0]?.product_id || "",
        product_name:
          names.length > 1 ? `${names.length} products` : names[0] || "",
        quantity: totalQty,
        unit_cost: 0,
        cash_amount: Number(form.cash_amount),
        credit_amount: Number(form.credit_amount),
        transfer_amount: Number(form.transfer_amount),
        transfer_reference: form.transfer_reference,
        evidence_url: form.evidence_url,
        date: form.date,
      });

      for (const it of form.items) {
        const p = products.find((x) => x.id === it.product_id);
        await base44.entities.Product.update(it.product_id, {
          stock_quantity: (p?.stock_quantity || 0) + Number(it.quantity),
        });
        await base44.entities.GoodsReceiptItem.create({
          goods_receipt_id: receipt.id,
          product_id: it.product_id,
          product_name: p?.name || "",
          quantity: Number(it.quantity),
          unit_cost: Number(it.unit_cost),
          line_total: Number(it.quantity) * Number(it.unit_cost),
        });
      }

      if (Number(form.credit_amount) > 0 && supplier) {
        await base44.entities.Supplier.update(supplier.id, {
          payable_balance:
            (supplier.payable_balance || 0) + Number(form.credit_amount),
        });
      }
      toast({ title: "Receipt recorded" });
      setOpen(false);
      setForm(emptyForm());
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

      <div className="rounded-xl border bg-card overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Supplier</TableHead>
              <TableHead>Products</TableHead>
              <TableHead>Qty</TableHead>
              <TableHead>Cash</TableHead>
              <TableHead className="w-10"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="text-center text-muted-foreground py-8"
                >
                  Loading…
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="text-center text-muted-foreground py-8"
                >
                  No receipts recorded.
                </TableCell>
              </TableRow>
            ) : filtered.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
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
                  <TableCell>{(r.cash_amount || 0).toLocaleString()}</TableCell>
                  <TableCell>
                    <RowActions
                      items={[
                        {
                          label: "View details",
                          icon: <Eye className="h-4 w-4" />,
                          onClick: () => openItems(r),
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
        <DialogContent className="max-w-2xl">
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

            <div>
              <div className="flex items-center justify-between mb-2">
                <Label>Products</Label>
                <Button size="sm" variant="outline" onClick={addItem}>
                  <Plus className="h-4 w-4" /> Add line
                </Button>
              </div>
              <div className="space-y-2">
                {form.items.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    No products added yet.
                  </p>
                )}
                {form.items.map((it, i) => (
                  <div
                    key={i}
                    className="grid grid-cols-12 gap-2 items-end rounded-lg border p-2"
                  >
                    <div className="col-span-12 md:col-span-6 grid gap-1">
                      <Label className="text-xs">Product</Label>
                      <select
                        className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
                        value={it.product_id}
                        onChange={(e) => onProductPick(i, e.target.value)}
                      >
                        <option value="">Select</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-4 md:col-span-2 grid gap-1">
                      <Label className="text-xs">Qty</Label>
                      <Input
                        type="number"
                        value={it.quantity}
                        onChange={(e) =>
                          updateItem(i, { quantity: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-span-4 md:col-span-3 grid gap-1">
                      <Label className="text-xs">
                        Unit Cost (auto, editable)
                      </Label>
                      <Input
                        type="number"
                        value={it.unit_cost}
                        onChange={(e) =>
                          updateItem(i, { unit_cost: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-span-4 md:col-span-1">
                      <button
                        onClick={() => removeItem(i)}
                        className="rounded p-2 hover:bg-accent text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border p-3 bg-muted/40">
              <p className="text-sm font-medium mb-3">
                Payment Split (total for this receipt)
              </p>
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

      {/* View receipt details */}
      <Dialog
        open={!!viewReceipt}
        onOpenChange={(v) => !v && setViewReceipt(null)}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              Receipt Details — {viewReceipt?.supplier_name} ({viewReceipt?.date})
            </DialogTitle>
          </DialogHeader>
          <div className="rounded-lg border p-3 bg-muted/40">
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <p className="text-xs text-muted-foreground">Credit</p>
                <p className="text-sm font-medium">
                  {(viewReceipt?.credit_amount || 0).toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Transfer</p>
                <p className="text-sm font-medium">
                  {(viewReceipt?.transfer_amount || 0).toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Ref</p>
                <p className="text-sm font-medium">
                  {viewReceipt?.transfer_reference || "—"}
                </p>
              </div>
            </div>
            <div className="mt-3">
              <p className="text-xs text-muted-foreground">Evidence</p>
              {viewReceipt?.evidence_url ? (
                <a
                  href={viewReceipt.evidence_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-medium text-primary underline underline-offset-2 inline-flex items-center gap-1"
                >
                  Open evidence <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <p className="text-sm font-medium">—</p>
              )}
            </div>
          </div>
          <p className="text-sm font-medium mt-2">Product Items</p>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Qty</TableHead>
                  <TableHead>Unit Cost</TableHead>
                  <TableHead>Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {viewItems.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="text-center text-muted-foreground py-8"
                    >
                      No items for this receipt.
                    </TableCell>
                  </TableRow>
                ) : (
                  viewItems.map((it) => (
                    <TableRow key={it.id}>
                      <TableCell>{it.product_name}</TableCell>
                      <TableCell>{it.quantity}</TableCell>
                      <TableCell>
                        {(it.unit_cost || 0).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        {(it.line_total || 0).toLocaleString()}
                      </TableCell>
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
    </div>
  );
}