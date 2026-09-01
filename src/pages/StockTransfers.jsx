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

export default function StockTransfers() {
  const { toast } = useToast();
  const [rows, setRows] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    from_name: "",
    from_type: "admin",
    to_name: "",
    to_type: "sales_manager",
    product_id: "",
    quantity: 0,
    payment_method: "cash",
    cash_amount: 0,
    credit_amount: 0,
    transfer_reference: "",
    proof_url: "",
    date: today(),
  });
  const [query, setQuery] = useState("");
  const [methodFilter, setMethodFilter] = useState("");
  const filtered = useMemo(
    () =>
      rows.filter((r) =>
        matchesQuery(
          r,
          [
            "from_name",
            "to_name",
            "product_name",
            "payment_method",
            "transfer_reference",
            "date",
          ],
          query,
          { payment_method: methodFilter },
        ),
      ),
    [rows, query, methodFilter],
  );
  const { pageItems, Pag } = usePagination(filtered);

  const load = async () => {
    setLoading(true);
    const [t, p] = await Promise.all([
      base44.entities.StockTransfer.list("-created_date", 200),
      base44.entities.Product.list(),
    ]);
    setRows(t);
    setProducts(p);
    setLoading(false);
  };
  useEffect(() => {
    load();
  }, []);

  const save = async () => {
    if (!form.product_id) {
      toast({ title: "Select a product", variant: "destructive" });
      return;
    }
    if (form.payment_method === "transfer" && !form.transfer_reference) {
      toast({
        title: "Transfer requires a transaction number",
        variant: "destructive",
      });
      return;
    }
    if (form.payment_method === "transfer" && !form.proof_url) {
      toast({ title: "Transfer requires proof", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const product = products.find((p) => p.id === form.product_id);
      const qty = Number(form.quantity);
      const payload = {
        ...form,
        quantity: qty,
        cash_amount: Number(form.cash_amount),
        credit_amount: Number(form.credit_amount),
        product_name: product?.name || "",
      };
      await base44.entities.StockTransfer.create(payload);
      if (form.from_type === "admin") {
        await base44.entities.Product.update(product.id, {
          stock_quantity: Math.max(0, (product.stock_quantity || 0) - qty),
        });
      }
      toast({ title: "Transfer recorded" });
      setOpen(false);
      setForm({
        from_name: "",
        from_type: "admin",
        to_name: "",
        to_type: "sales_manager",
        product_id: "",
        quantity: 0,
        payment_method: "cash",
        cash_amount: 0,
        credit_amount: 0,
        transfer_reference: "",
        proof_url: "",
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
            Stock Transfers
          </h1>
        </div>
        <Button onClick={() => setOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" /> Transfer Stock
        </Button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2 sm:gap-3">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search by party, product, method, reference…"
          noMargin
        />
        <FilterSelect
          label="Method"
          value={methodFilter}
          onChange={setMethodFilter}
          options={[
            { value: "cash", label: "Cash" },
            { value: "credit", label: "Credit" },
            { value: "split", label: "Split" },
            { value: "transfer", label: "Transfer" },
          ]}
        />
      </div>

      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>From</TableHead>
              <TableHead>To</TableHead>
              <TableHead>Product</TableHead>
              <TableHead>Qty</TableHead>
              <TableHead>Method</TableHead>
              <TableHead>Cash</TableHead>
              <TableHead>Credit</TableHead>
              <TableHead>Reference</TableHead>
              <TableHead>Proof</TableHead>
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
                  No transfers recorded.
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
                  <TableCell>
                    {r.from_name}{" "}
                    <span className="text-xs text-muted-foreground">
                      ({r.from_type})
                    </span>
                  </TableCell>
                  <TableCell>
                    {r.to_name}{" "}
                    <span className="text-xs text-muted-foreground">
                      ({r.to_type})
                    </span>
                  </TableCell>
                  <TableCell>{r.product_name}</TableCell>
                  <TableCell>{r.quantity}</TableCell>
                  <TableCell>{r.payment_method}</TableCell>
                  <TableCell>{(r.cash_amount || 0).toLocaleString()}</TableCell>
                  <TableCell>
                    {(r.credit_amount || 0).toLocaleString()}
                  </TableCell>
                  <TableCell>{r.transfer_reference || "—"}</TableCell>
                  <TableCell>
                    {r.proof_url ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        asChild
                      >
                        <a
                          href={r.proof_url}
                          target="_blank"
                          rel="noreferrer"
                          title="View proof"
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
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Transfer Stock</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2 max-h-[65vh] overflow-y-auto">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label>From Name</Label>
                <Input
                  value={form.from_name}
                  onChange={(e) =>
                    setForm({ ...form, from_name: e.target.value })
                  }
                />
              </div>
              <div className="grid gap-1.5">
                <Label>From Type</Label>
                <select
                  className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                  value={form.from_type}
                  onChange={(e) =>
                    setForm({ ...form, from_type: e.target.value })
                  }
                >
                  <option value="admin">Admin</option>
                  <option value="sales_manager">Sales Manager</option>
                  <option value="sales_agent">Sales Agent</option>
                  <option value="individual_distributor">
                    Individual Distributor
                  </option>
                </select>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label>To Name</Label>
                <Input
                  value={form.to_name}
                  onChange={(e) =>
                    setForm({ ...form, to_name: e.target.value })
                  }
                />
              </div>
              <div className="grid gap-1.5">
                <Label>To Type</Label>
                <select
                  className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                  value={form.to_type}
                  onChange={(e) =>
                    setForm({ ...form, to_type: e.target.value })
                  }
                >
                  <option value="sales_manager">Sales Manager</option>
                  <option value="sales_agent">Sales Agent</option>
                  <option value="individual_distributor">
                    Individual Distributor
                  </option>
                </select>
              </div>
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
                <Label>Payment Method</Label>
                <select
                  className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                  value={form.payment_method}
                  onChange={(e) =>
                    setForm({ ...form, payment_method: e.target.value })
                  }
                >
                  <option value="cash">Cash</option>
                  <option value="credit">Credit</option>
                  <option value="split">Split</option>
                  <option value="transfer">Transfer</option>
                </select>
              </div>
            </div>
            {form.payment_method !== "transfer" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label>Cash Amount</Label>
                  <Input
                    type="number"
                    value={form.cash_amount}
                    onChange={(e) =>
                      setForm({ ...form, cash_amount: Number(e.target.value) })
                    }
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label>Credit Amount</Label>
                  <Input
                    type="number"
                    value={form.credit_amount}
                    onChange={(e) =>
                      setForm({ ...form, credit_amount: Number(e.target.value) })
                    }
                  />
                </div>
              </div>
            )}
            {form.payment_method === "transfer" && (
              <>
                <div className="grid gap-1.5">
                  <Label>Transfer Transaction Number *</Label>
                  <Input
                    value={form.transfer_reference}
                    onChange={(e) =>
                      setForm({ ...form, transfer_reference: e.target.value })
                    }
                    placeholder="Bank / mobile money txn number"
                  />
                </div>
                <ProofInput
                  label="Transfer Proof (receipt / slip — link or file)"
                  value={form.proof_url}
                  onChange={(url) => setForm({ ...form, proof_url: url })}
                />
              </>
            )}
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
