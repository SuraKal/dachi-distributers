import React, { useState, useEffect, useMemo } from "react";
import { useParams, Link } from "react-router-dom";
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
import BackButton from "@/components/BackButton";
import usePagination from "@/components/PaginationControls";
import { cn } from "@/lib/utils";
import { Package, Pencil, Plus } from "lucide-react";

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

const statusColor = {
  pending: "bg-amber-100 text-amber-800",
  accepted: "bg-blue-100 text-blue-800",
  rejected: "bg-red-100 text-red-800",
  completed: "bg-emerald-100 text-emerald-800",
};

export default function ProductDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const me = user?.full_name || user?.phone;
  const { toast } = useToast();

  const [p, setP] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saleItems, setSaleItems] = useState([]);
  const [sales, setSales] = useState([]);
  const [dispatches, setDispatches] = useState([]);
  const [dspItems, setDspItems] = useState([]);
  const [returns, setReturns] = useState([]);
  const [hist, setHist] = useState([]);
  const [suppliers, setSuppliers] = useState([]);

  const [tab, setTab] = useState("overview");

  const [editOpen, setEditOpen] = useState(false);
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

  const [restock, setRestock] = useState({
    qty: "",
    source: "",
    reference: "",
    date: today(),
  });
  const [restockSaving, setRestockSaving] = useState(false);
  const [sourceOther, setSourceOther] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const prod = await base44.entities.Product.get(id);
      const [
        allSaleItems,
        allSales,
        dis,
        allDspItems,
        allReturns,
        adjustments,
        suppliers,
      ] = await Promise.all([
        base44.entities.SaleItem.list("-created_date", 1000).catch(() => []),
        base44.entities.Sale.list("-created_date", 200).catch(() => []),
        base44.entities.Dispatch.list("-created_date", 500).catch(() => []),
        base44.entities.DispatchItem.list("-created_date", 1000).catch(() => []),
        base44.entities.Return.list("-created_date", 500).catch(() => []),
        base44.entities.StockAdjustment.filter({ product_id: id }).catch(
          () => [],
        ),
        base44.entities.Supplier.list().catch(() => []),
      ]);
      setP(prod);
      setSaleItems(
        allSaleItems.filter((si) => si.product_id === id),
      );
      setSales(allSales);
      setDispatches(dis);
      setDspItems(allDspItems.filter((di) => di.product_id === id));
      setReturns(allReturns.filter((r) => r.product_id === id));
      setHist(
        [...(adjustments || [])].sort((a, b) =>
          (b.date || "").localeCompare(a.date || ""),
        ),
      );
      setSuppliers(suppliers || []);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, [id]);

  const unitLabel = p
    ? `${p.unit_size && p.unit_size !== 1 ? `${p.unit_size} ` : ""}${p.unit_type || "piece"}`
    : "";
  const fmtQty = (q) => {
    const n = Number(q || 0).toLocaleString();
    return unitLabel ? `${n} × ${unitLabel}` : `${n}`;
  };

  const dispatchRows = useMemo(() => {
    const byDispatch = new Map();
    for (const di of dspItems) {
      if (!byDispatch.has(di.dispatch_id)) byDispatch.set(di.dispatch_id, []);
      byDispatch.get(di.dispatch_id).push(di);
    }
    const rows = [];
    for (const [did, items] of byDispatch) {
      const d = dispatches.find((x) => x.id === did);
      const dispatched = items.reduce((a, x) => a + (x.quantity || 0), 0);
      const saleIds = new Set(
        sales
          .filter(
            (s) =>
              s.dispatch_id === did || (d && s.dispatch_code === d.code),
          )
          .map((s) => s.id),
      );
      const sold = saleItems
        .filter((si) => saleIds.has(si.sale_id))
        .reduce((a, x) => a + (x.quantity || 0), 0);
      const returned = returns
        .filter(
          (r) =>
            (r.dispatch_id === did || (d && r.dispatch_code === d.code)) &&
            r.status === "approved",
        )
        .reduce((a, x) => a + (x.quantity || 0), 0);
      rows.push({
        dispatch: d || { id: did, code: did, type: "", is_closed: false },
        dispatched,
        sold,
        returned,
        remaining: Math.max(0, dispatched - sold - returned),
      });
    }
    rows.sort((a, b) =>
      (b.dispatch?.date || "").localeCompare(a.dispatch?.date || ""),
    );
    return rows;
  }, [dspItems, dispatches, sales, saleItems, returns]);

  const totals = useMemo(() => {
    const soldQty = saleItems.reduce((a, x) => a + (x.quantity || 0), 0);
    const revenue = saleItems.reduce(
      (a, x) => a + (x.line_total || (x.quantity || 0) * (x.unit_price || 0)),
      0,
    );
    const returnedQty = returns
      .filter((x) => x.status === "approved")
      .reduce((a, x) => a + (x.quantity || 0), 0);
    const activeQty = dispatchRows
      .filter((r) => r.dispatch && !r.dispatch.is_closed)
      .reduce((a, x) => a + x.dispatched, 0);
    return { soldQty, revenue, returnedQty, activeQty };
  }, [saleItems, returns, dispatchRows]);

  const saleById = useMemo(
    () => new Map(sales.map((s) => [s.id, s])),
    [sales],
  );
  const salesRows = useMemo(
    () =>
      [...saleItems]
        .map((si) => ({ ...si, sale: saleById.get(si.sale_id) }))
        .sort((a, b) =>
          (b.sale?.date || b.date || "").localeCompare(a.sale?.date || a.date || ""),
        ),
    [saleItems, saleById],
  );
  const pSales = usePagination(salesRows);
  const pHist = usePagination(hist);

  const openEdit = () => {
    setForm({
      name: p?.name || "",
      sku: p?.sku || "",
      unit_type: p?.unit_type || "piece",
      unit_size: p?.unit_size || 1,
      selling_price: p?.selling_price || 0,
      acquisition_cost: p?.acquisition_cost || 0,
      stock_quantity: p?.stock_quantity || 0,
      image_url: p?.image_url || "",
    });
    setEditOpen(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      await base44.entities.Product.update(p.id, {
        name: form.name,
        sku: form.sku,
        unit_type: form.unit_type,
        unit_size: Number(form.unit_size),
        selling_price: Number(form.selling_price),
        acquisition_cost: Number(form.acquisition_cost),
        stock_quantity: Number(form.stock_quantity),
        image_url: form.image_url,
      });
      setEditOpen(false);
      toast({ title: "Product updated" });
      await load();
    } finally {
      setSaving(false);
    }
  };

  const saveRestock = async () => {
    const qty = Number(restock.qty);
    if (!qty || qty <= 0) {
      toast({
        title: "Enter a positive quantity",
        variant: "destructive",
      });
      return;
    }
    setRestockSaving(true);
    try {
      await base44.entities.Product.update(p.id, {
        stock_quantity: (p.stock_quantity || 0) + qty,
      });
      await base44.entities.StockAdjustment.create({
        product_id: p.id,
        product_name: p.name,
        quantity_change: qty,
        reason: "restock",
        source: restock.source,
        reference: restock.reference,
        date: restock.date,
        created_by_name: me,
      });
      toast({ title: `Restocked ${qty} ${unitLabel || "units"}` });
      setRestock({ qty: "", source: "", reference: "", date: today() });
      setSourceOther(false);
      await load();
    } finally {
      setRestockSaving(false);
    }
  };

  const tabs = [
    { key: "overview", label: "Overview", count: 0 },
    { key: "sales", label: "Sales", count: salesRows.length },
    { key: "history", label: "History", count: hist.length },
    { key: "restock", label: "Restock", count: 0 },
  ];

  if (loading)
    return (
      <div className="py-10 text-center text-muted-foreground">Loading…</div>
    );
  if (!p)
    return (
      <div className="py-10 text-center text-muted-foreground">
        Product not found.
      </div>
    );

  return (
    <div>
      <BackButton label="Back" className="mb-4 -ml-1" />

      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 overflow-hidden rounded-xl border bg-muted">
            {p.image_url ? (
              <Image
                src={p.image_url}
                alt={p.name}
                fittingType="cover"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <Package className="h-6 w-6 text-muted-foreground" />
              </div>
            )}
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {p.name}
            </h1>
            <p className="text-sm text-muted-foreground">
              {p.sku ? `${p.sku} · ` : ""}
              {unitLabel}
            </p>
            <p className="text-xs text-muted-foreground">
              Selling{" "}
              <span className="font-medium text-emerald-700">
                {(p.selling_price || 0).toLocaleString()}
              </span>
              {" · "}Cost{" "}
              <span className="font-medium">
                {(p.acquisition_cost || 0).toLocaleString()}
              </span>
              {" · "}Warehouse stock{" "}
              <span className="font-medium">
                {fmtQty(p.stock_quantity)}
              </span>
            </p>
          </div>
        </div>
        <Button onClick={openEdit} variant="outline" className="gap-2">
          <Pencil className="h-4 w-4" /> Edit
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Stock left (warehouse)</p>
          <p
            className="font-medium"
            title={unitLabel ? `Each item is ${unitLabel}` : undefined}
          >
            {fmtQty(p.stock_quantity)}
          </p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">In active dispatch</p>
          <p
            className="font-medium text-amber-700"
            title={unitLabel ? `Each item is ${unitLabel}` : undefined}
          >
            {fmtQty(totals.activeQty)}
          </p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Sold</p>
          <p
            className="font-medium text-emerald-700"
            title={unitLabel ? `Each item is ${unitLabel}` : undefined}
          >
            {fmtQty(totals.soldQty)}
          </p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Returned</p>
          <p
            className="font-medium"
            title={unitLabel ? `Each item is ${unitLabel}` : undefined}
          >
            {fmtQty(totals.returnedQty)}
          </p>
        </div>
      </div>

      <div className="mb-6 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors",
              tab === t.key
                ? "border-primary bg-primary text-primary-foreground"
                : "border-input bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
            )}
          >
            {t.label}
            {t.count ? (
              <span
                className={cn(
                  "rounded-full px-1.5 text-xs",
                  tab === t.key ? "bg-white/20" : "bg-muted",
                )}
              >
                {t.count}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      <div className="grid min-w-0 gap-6">
        <section className={cn("min-w-0", tab === "overview" ? "" : "hidden")}>
          <h2 className="text-lg font-semibold mb-2">
            Dispatches carrying this product ({dispatchRows.length})
          </h2>
          <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
            <Table className="min-w-[720px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Dispatch</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Dispatched</TableHead>
                  <TableHead className="text-right">Sold</TableHead>
                  <TableHead className="text-right">Returned</TableHead>
                  <TableHead className="text-right">Remaining</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {dispatchRows.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="text-center text-muted-foreground py-6"
                    >
                      This product is not on any dispatch.
                    </TableCell>
                  </TableRow>
                ) : (
                  dispatchRows.map((r) => (
                    <TableRow key={r.dispatch.id}>
                      <TableCell>
                        <Link
                          to={`/dispatch/${r.dispatch.id}`}
                          className="font-mono text-xs text-primary hover:underline"
                        >
                          {r.dispatch.code || r.dispatch.id}
                        </Link>
                      </TableCell>
                      <TableCell>{r.dispatch.type === "individual" ? "Individual" : "In-house"}</TableCell>
                      <TableCell>
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                            r.dispatch.is_closed
                              ? "bg-zinc-200 text-zinc-600"
                              : statusColor[r.dispatch.status] || ""
                          }`}
                        >
                          {r.dispatch.is_closed ? "closed" : r.dispatch.status || "—"}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">{r.dispatched}</TableCell>
                      <TableCell className="text-right text-emerald-700">
                        {r.sold}
                      </TableCell>
                      <TableCell className="text-right text-amber-700">
                        {r.returned}
                      </TableCell>
                      <TableCell className="text-right">
                        <span
                          className={
                            r.remaining > 0
                              ? "font-semibold text-red-600"
                              : "text-emerald-700"
                          }
                        >
                          {r.remaining}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </section>

        <section className={cn("min-w-0", tab === "sales" ? "" : "hidden")}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <h2 className="text-lg font-semibold">
              Sales of this product ({salesRows.length})
            </h2>
            <p className="text-sm text-muted-foreground">
              Total revenue{" "}
              <span className="font-semibold text-emerald-700">
                {totals.revenue.toLocaleString()}
              </span>
            </p>
          </div>
          <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
            <Table className="min-w-[800px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Sale</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Client</TableHead>
                  <TableHead>Dispatch</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="text-right">Unit Price</TableHead>
                  <TableHead className="text-right">Line Total</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pSales.pageItems.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="text-center text-muted-foreground py-6"
                    >
                      No sales recorded for this product yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  pSales.pageItems.map((si) => (
                    <TableRow key={si.id}>
                      <TableCell className="font-mono text-xs">
                        {si.sale?.code || si.sale_id.slice(0, 8)}
                      </TableCell>
                      <TableCell>{si.sale?.date || si.date || "—"}</TableCell>
                      <TableCell className="font-medium">
                        {si.sale?.client_name || "—"}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {si.sale?.dispatch_code || "—"}
                      </TableCell>
                      <TableCell className="text-right">{si.quantity}</TableCell>
                      <TableCell className="text-right">
                        {(si.unit_price || 0).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right">
                        {(si.line_total || si.quantity * si.unit_price || 0).toLocaleString()}
                      </TableCell>
                      <TableCell>{si.sale?.confirmation_status || "—"}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <pSales.Pag />
        </section>

        <section className={cn("min-w-0", tab === "history" ? "" : "hidden")}>
          <h2 className="text-lg font-semibold mb-2">
            Stock history ({hist.length})
          </h2>
          <div className="min-w-0 overflow-hidden rounded-xl border bg-card">
            <Table className="min-w-[680px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Change</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Source</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>By</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pHist.pageItems.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="text-center text-muted-foreground py-6"
                    >
                      No stock adjustments yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  pHist.pageItems.map((h) => (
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
                      <TableCell>{h.source || "—"}</TableCell>
                      <TableCell className="max-w-xs">
                        {h.reference || "—"}
                      </TableCell>
                      <TableCell>{h.created_by_name || "—"}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <pHist.Pag />
        </section>

        <section className={tab === "restock" ? "" : "hidden"}>
          <div className="max-w-xl rounded-xl border bg-card p-5">
            <h2 className="text-lg font-semibold mb-1">Restock</h2>
            <p className="mb-4 text-sm text-muted-foreground">
              Add stock to the warehouse. Current stock:{" "}
              <b>{fmtQty(p.stock_quantity)}</b>
            </p>
            <div className="grid gap-4">
              <div className="grid gap-1.5">
                <Label>Quantity to add</Label>
                <Input
                  type="number"
                  value={restock.qty}
                  onChange={(e) =>
                    setRestock({ ...restock, qty: e.target.value })
                  }
                  placeholder="e.g. 100"
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Source</Label>
                <select
                  className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
                  value={sourceOther ? "__other__" : restock.source}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === "__other__") {
                      setSourceOther(true);
                      setRestock({ ...restock, source: "" });
                    } else {
                      setSourceOther(false);
                      setRestock({ ...restock, source: v });
                    }
                  }}
                >
                  <option value="">Select supplier</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                  <option value="__other__">
                    Other (type manually)…
                  </option>
                </select>
                {sourceOther && (
                  <Input
                    value={restock.source}
                    onChange={(e) =>
                      setRestock({ ...restock, source: e.target.value })
                    }
                    placeholder="Supplier / location"
                  />
                )}
              </div>
              <div className="grid gap-1.5">
                <Label>Reference / Note</Label>
                <Input
                  value={restock.reference}
                  onChange={(e) =>
                    setRestock({ ...restock, reference: e.target.value })
                  }
                  placeholder="Invoice no., note"
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Date</Label>
                <Input
                  type="date"
                  value={restock.date}
                  onChange={(e) =>
                    setRestock({ ...restock, date: e.target.value })
                  }
                />
              </div>
              <Button
                onClick={saveRestock}
                disabled={restockSaving}
                className="justify-self-start gap-2"
              >
                <Plus className="h-4 w-4" />
                {restockSaving ? "Saving…" : "Restock"}
              </Button>
            </div>
          </div>
        </section>
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Edit Product</DialogTitle>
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
                    setForm({
                      ...form,
                      acquisition_cost: Number(e.target.value),
                    })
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
    </div>
  );
}
