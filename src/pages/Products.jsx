import React, { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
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
import FileInput from "@/components/FileInput";
import { Image } from "@/components/ui/image";
import { Link } from "react-router-dom";
import { Plus, Pencil, Boxes, History, Package } from "lucide-react";
import usePagination, {
  matchesQuery,
} from "@/components/PaginationControls";
import SearchInput from "@/components/SearchInput";
import FilterSelect from "@/components/FilterSelect";
import BackButton from "@/components/BackButton";

const today = () => new Date().toISOString().slice(0, 10);
const unitTypes = [
  "piece",
  "kilo",
  "gram",
  "liter",
  "ml",
  "box",
  "pack",
  "carton",
  "dozen",
  "other",
];

export default function Products() {
  const { user } = useAuth();
  const me = user?.full_name || user?.phone;
  const { toast } = useToast();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: "",
    sku: "",
    unit_type: "piece",
    unit_size: 1,
    selling_price: 0,
    acquisition_cost: 0,
    stock_quantity: 0,
    image_url: "",
  });
  const [saving, setSaving] = useState(false);

  const [adjOpen, setAdjOpen] = useState(false);
  const [adjProduct, setAdjProduct] = useState(null);
  const [adj, setAdj] = useState({
    quantity_change: 0,
    reason: "restock",
    source: "",
    reference: "",
    date: today(),
  });
  const [adjSaving, setAdjSaving] = useState(false);
  const [suppliers, setSuppliers] = useState([]);
  const [sourceOther, setSourceOther] = useState(false);

  const [histOpen, setHistOpen] = useState(false);
  const [histProduct, setHistProduct] = useState(null);
  const [hist, setHist] = useState([]);
  const [dispQty, setDispQty] = useState({});
  const [soldQty, setSoldQty] = useState({});
  const [query, setQuery] = useState("");
  const [unitFilter, setUnitFilter] = useState("");
  const filtered = useMemo(
    () =>
      rows.filter((r) =>
        matchesQuery(r, ["name", "sku", "unit_type"], query, {
          unit_type: unitFilter,
        }),
      ),
    [rows, query, unitFilter],
  );
  const { pageItems, Pag } = usePagination(filtered, 8);

  const load = async () => {
    setLoading(true);
    try {
      const [prods, dspItems, dis, saleItems, suppliers] = await Promise.all([
        base44.entities.Product.list("-created_date", 200),
        base44.entities.DispatchItem.list("-created_date", 1000),
        base44.entities.Dispatch.list("-created_date", 500),
        base44.entities.SaleItem.list("-created_date", 1000),
        base44.entities.Supplier.list().catch(() => []),
      ]);
      setSuppliers(suppliers || []);
      const closed = new Set(
        dis.filter((x) => x.is_closed).map((x) => x.id),
      );
      const dispatched = {};
      dspItems.forEach((it) => {
        if (closed.has(it.dispatch_id)) return;
        dispatched[it.product_id] =
          (dispatched[it.product_id] || 0) + (it.quantity || 0);
      });
      const sold = {};
      saleItems.forEach((it) => {
        sold[it.product_id] = (sold[it.product_id] || 0) + (it.quantity || 0);
      });
      setRows(prods);
      setDispQty(dispatched);
      setSoldQty(sold);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const openAdd = () => {
    setEditing(null);
    setForm({
      name: "",
      sku: "",
      unit_type: "piece",
      unit_size: 1,
      selling_price: 0,
      acquisition_cost: 0,
      stock_quantity: 0,
      image_url: "",
    });
    setEditOpen(true);
  };
  const openEdit = (r) => {
    setEditing(r);
    setForm({
      name: r.name,
      sku: r.sku,
      unit_type: r.unit_type || "piece",
      unit_size: r.unit_size || 1,
      selling_price: r.selling_price,
      acquisition_cost: r.acquisition_cost,
      stock_quantity: r.stock_quantity,
      image_url: r.image_url || "",
    });
    setEditOpen(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        sku: form.sku,
        unit_type: form.unit_type,
        unit_size: Number(form.unit_size),
        selling_price: Number(form.selling_price),
        acquisition_cost: Number(form.acquisition_cost),
        stock_quantity: Number(form.stock_quantity),
        image_url: form.image_url,
      };
      if (editing) await base44.entities.Product.update(editing.id, payload);
      else await base44.entities.Product.create(payload);
      setEditOpen(false);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const openAdjust = (r) => {
    setAdjProduct(r);
    setAdj({
      quantity_change: 0,
      reason: "restock",
      source: "",
      reference: "",
      date: today(),
    });
    setAdjOpen(true);
    setSourceOther(false);
  };
  const saveAdjust = async () => {
    setAdjSaving(true);
    try {
      const change = Number(adj.quantity_change);
      await base44.entities.Product.update(adjProduct.id, {
        stock_quantity: Math.max(0, (adjProduct.stock_quantity || 0) + change),
      });
      await base44.entities.StockAdjustment.create({
        product_id: adjProduct.id,
        product_name: adjProduct.name,
        quantity_change: change,
        reason: adj.reason,
        source: adj.source,
        reference: adj.reference,
        date: adj.date,
        created_by_name: me,
      });
      toast({ title: "Stock adjusted" });
      setAdjOpen(false);
      await load();
    } finally {
      setAdjSaving(false);
    }
  };

  const openHistory = async (r) => {
    setHistProduct(r);
    const all = await base44.entities.StockAdjustment.filter({
      product_id: r.id,
    });
    setHist(all.sort((a, b) => (b.date || "").localeCompare(a.date || "")));
    setHistOpen(true);
  };

  const unitLabel = (r) => {
    const size = r.unit_size && r.unit_size !== 1 ? `${r.unit_size} ` : "";
    return `${size}${r.unit_type || "piece"}`;
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <div className="flex items-center gap-3">
          <BackButton />
          <h1 className="text-2xl font-semibold tracking-tight">Products</h1>
        </div>
        <Button onClick={openAdd} className="gap-2">
          <Plus className="h-4 w-4" /> Add Product
        </Button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2 sm:gap-3">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search by name or SKU…"
          noMargin
        />
        <FilterSelect
          label="Unit"
          value={unitFilter}
          onChange={setUnitFilter}
          options={[
            { value: "piece", label: "Piece" },
            { value: "kilo", label: "Kilo" },
            { value: "gram", label: "Gram" },
            { value: "liter", label: "Liter" },
            { value: "ml", label: "ML" },
            { value: "box", label: "Box" },
            { value: "pack", label: "Pack" },
            { value: "carton", label: "Carton" },
            { value: "dozen", label: "Dozen" },
            { value: "other", label: "Other" },
          ]}
        />
      </div>

      {loading ? (
        <div className="rounded-xl border bg-card p-10 text-center text-muted-foreground">
          Loading…
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border bg-card p-10 text-center text-muted-foreground">
          No products yet.
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border bg-card p-10 text-center text-muted-foreground">
          No results for "{query}".
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {pageItems.map((r) => (
            <div
              key={r.id}
              className="overflow-hidden rounded-xl border bg-card transition-shadow hover:shadow-md"
            >
              <Link to={`/product/${r.id}`}>
                <div className="relative aspect-square w-full bg-muted">
                  {r.image_url ? (
                    <Image
                      src={r.image_url}
                      alt={r.name}
                      fittingType="cover"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-muted">
                      <Package className="h-10 w-10 text-muted-foreground" />
                    </div>
                  )}
                </div>
              </Link>
              <div className="p-3">
                <Link to={`/product/${r.id}`}>
                  <p className="truncate font-medium hover:text-primary hover:underline">
                    {r.name}
                  </p>
                </Link>
                <p className="text-xs text-muted-foreground">
                  {r.sku || "—"} · {unitLabel(r)}
                </p>
                <div className="mt-2 flex items-baseline justify-between">
                  <p className="text-sm font-semibold">
                    {(r.selling_price || 0).toLocaleString()}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    cost {(r.acquisition_cost || 0).toLocaleString()}
                  </p>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <p className="text-xs">
                    <span className="text-muted-foreground">Available stock </span>
                    <b className="text-emerald-700">
                      {r.stock_quantity || 0}
                      {unitLabel(r) ? ` × ${unitLabel(r)}` : ""}
                    </b>
                  </p>
                  <div className="flex gap-1">
                    <button
                      onClick={() => openAdjust(r)}
                      title="Adjust stock"
                      className="rounded p-1.5 hover:bg-accent"
                    >
                      <Boxes className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => openHistory(r)}
                      title="History"
                      className="rounded p-1.5 hover:bg-accent"
                    >
                      <History className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => openEdit(r)}
                      title="Edit"
                      className="rounded p-1.5 hover:bg-accent"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span>
                    <span className="text-muted-foreground">Dispatched </span>
                    <b className="text-amber-700">
                      {dispQty[r.id] || 0}
                      {unitLabel(r) ? ` × ${unitLabel(r)}` : ""}
                    </b>
                  </span>
                  <span>
                    <span className="text-muted-foreground">Sold </span>
                    <b className="text-sky-700">
                      {soldQty[r.id] || 0}
                      {unitLabel(r) ? ` × ${unitLabel(r)}` : ""}
                    </b>
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Pag />

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Product" : "Add Product"}
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2 max-h-[65vh] overflow-y-auto">
            <div className="grid gap-1.5">
              <Label>Name</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="grid gap-1.5">
              <Label>SKU</Label>
              <Input
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label>Unit Type</Label>
                <select
                  className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                  value={form.unit_type}
                  onChange={(e) =>
                    setForm({ ...form, unit_type: e.target.value })
                  }
                >
                  {unitTypes.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-1.5">
                <Label>Unit Size</Label>
                <Input
                  type="number"
                  value={form.unit_size}
                  onChange={(e) =>
                    setForm({ ...form, unit_size: Number(e.target.value) })
                  }
                  placeholder="e.g. 1, 0.5, 2"
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label>Selling Price</Label>
                <Input
                  type="number"
                  value={form.selling_price}
                  onChange={(e) =>
                    setForm({ ...form, selling_price: Number(e.target.value) })
                  }
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Acquisition Cost</Label>
                <Input
                  type="number"
                  value={form.acquisition_cost}
                  onChange={(e) =>
                    setForm({ ...form, acquisition_cost: Number(e.target.value) })
                  }
                />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label>Stock Quantity</Label>
              <Input
                type="number"
                value={form.stock_quantity}
                onChange={(e) =>
                  setForm({ ...form, stock_quantity: Number(e.target.value) })
                }
              />
            </div>
            <FileInput
              label="Product Image"
              value={form.image_url}
              onChange={(url) => setForm({ ...form, image_url: url })}
            />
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

      <Dialog open={adjOpen} onOpenChange={setAdjOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Adjust Stock — {adjProduct?.name}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <p className="text-sm text-muted-foreground">
              Current stock: <b>{adjProduct?.stock_quantity || 0}</b>
            </p>
            <div className="grid gap-1.5">
              <Label>Quantity Change (+/-)</Label>
              <Input
                type="number"
                value={adj.quantity_change}
                onChange={(e) =>
                  setAdj({ ...adj, quantity_change: Number(e.target.value) })
                }
                placeholder="e.g. 50 or -10"
              />
            </div>
            <div className="grid gap-1.5">
              <Label>Reason</Label>
              <select
                className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                value={adj.reason}
                onChange={(e) => setAdj({ ...adj, reason: e.target.value })}
              >
                {[
                  "restock",
                  "return",
                  "damage",
                  "correction",
                  "transfer_in",
                  "transfer_out",
                  "sale",
                  "other",
                ].map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label>Source</Label>
              <select
                className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
                value={sourceOther ? "__other__" : adj.source}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === "__other__") {
                    setSourceOther(true);
                    setAdj({ ...adj, source: "" });
                  } else {
                    setSourceOther(false);
                    setAdj({ ...adj, source: v });
                  }
                }}
              >
                <option value="">Select supplier</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
                <option value="__other__">Other (type manually)…</option>
              </select>
              {sourceOther && (
                <Input
                  value={adj.source}
                  onChange={(e) =>
                    setAdj({ ...adj, source: e.target.value })
                  }
                  placeholder="Supplier / location"
                />
              )}
            </div>
            <div className="grid gap-1.5">
              <Label>Reference / Note</Label>
              <Input
                value={adj.reference}
                onChange={(e) => setAdj({ ...adj, reference: e.target.value })}
                placeholder="Invoice no., reason details"
              />
            </div>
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
            <Button onClick={saveAdjust} disabled={adjSaving}>
              {adjSaving ? "Saving…" : "Save Adjustment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={histOpen} onOpenChange={setHistOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Stock History — {histProduct?.name}</DialogTitle>
          </DialogHeader>
          <div className="max-h-[60vh] overflow-y-auto overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Change</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>By</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {hist.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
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
                          h.quantity_change >= 0
                            ? "text-emerald-600"
                            : "text-red-600"
                        }
                      >
                        {h.quantity_change >= 0 ? "+" : ""}
                        {h.quantity_change}
                      </TableCell>
                      <TableCell>{h.reason}</TableCell>
                      <TableCell className="max-w-xs">
                        {h.reference || h.source || "—"}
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
    </div>
  );
}
