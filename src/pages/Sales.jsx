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
import ProofInput from "@/components/ProofInput";
import { Plus, Check, AlertTriangle, Trash2, Eye } from "lucide-react";
import usePagination, {
  matchesQuery,
} from "@/components/PaginationControls";
import SearchInput from "@/components/SearchInput";
import FilterSelect from "@/components/FilterSelect";
import BackButton from "@/components/BackButton";
import RowActions from "@/components/RowActions";

const statusColor = {
  pending: "bg-amber-100 text-amber-800",
  confirmed: "bg-emerald-100 text-emerald-800",
  disputed: "bg-red-100 text-red-800",
};
const today = () => new Date().toISOString().slice(0, 10);
const genCode = (p) =>
  `${p}-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.random().toString(36).toUpperCase().slice(2, 6)}`;

export default function Sales() {
  const { user } = useAuth();
  const role = user?.role || "admin";
  const myName = user?.full_name || user?.phone;
  const isAgent = role === "sales_agent";
  const { toast } = useToast();
  const [rows, setRows] = useState([]);
  const [clients, setClients] = useState([]);
  const [products, setProducts] = useState([]);
  const [distributors, setDistributors] = useState([]);
  const [agents, setAgents] = useState([]);
  const [dispatches, setDispatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [viewSale, setViewSale] = useState(null);
  const [viewItems, setViewItems] = useState([]);
  const [form, setForm] = useState({
    seller_type: isAgent ? "agent" : "",
    seller_name: isAgent ? myName : "",
    client_id: "",
    dispatch_id: "",
    dispatch_code: "",
    date: today(),
    cash_amount: 0,
    credit_amount: 0,
    transfer_amount: 0,
    transfer_proof_url: "",
    items: [],
  });
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [transferFilter, setTransferFilter] = useState("");
  const [sellerFilter, setSellerFilter] = useState("");
  const filtered = useMemo(
    () =>
      rows.filter((r) =>
        matchesQuery(
          r,
          [
            "code",
            "client_name",
            "product_name",
            "confirmation_status",
            "transfer_status",
            "seller_name",
            "date",
          ],
          query,
          {
            confirmation_status: statusFilter,
            transfer_status: transferFilter,
            seller_type: sellerFilter,
          },
        ),
      ),
    [rows, query, statusFilter, transferFilter, sellerFilter],
  );
  const { pageItems, Pag } = usePagination(filtered);

  const load = async () => {
    setLoading(true);
    const [s, c, p, d, dis, us] = await Promise.all([
      base44.entities.Sale.list("-created_date", 200),
      base44.entities.Client.list(),
      base44.entities.Product.list(),
      base44.entities.IndividualDistributor.list(),
      base44.entities.Dispatch.list("-created_date", 200),
      base44.entities.User.list(),
    ]);
    setRows(isAgent ? s.filter((r) => r.seller_name === myName) : s);
    setClients(c);
    setProducts(p);
    setDistributors(d);
    setAgents(us.filter((u) => u.role === "sales_agent"));
    setDispatches(
      isAgent
        ? dis.filter((x) => (x.agent_ids || "").split(",").includes(user.id))
        : dis,
    );
    setLoading(false);
  };
  useEffect(() => {
    load();
  }, []);

  const addItem = () =>
    setForm((f) => ({
      ...f,
      items: [...f.items, { product_id: "", quantity: 1, unit_price: 0 }],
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
    updateItem(i, { product_id: pid, unit_price: p?.selling_price || 0 });
  };

  const save = async () => {
    if (!form.client_id) {
      toast({ title: "Select a client", variant: "destructive" });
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
    if (Number(form.transfer_amount) > 0 && !form.transfer_proof_url) {
      toast({ title: "Transfer requires proof", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const client = clients.find((c) => c.id === form.client_id);
      const credit = Number(form.credit_amount);
      const newBalance = (client?.balance || 0) + credit;
      const overLimit =
        client && credit > 0 && newBalance > (client.credit_limit || 0);
      const totalQty = form.items.reduce(
        (s, it) => s + Number(it.quantity || 0),
        0,
      );
      const totalAmount = form.items.reduce(
        (s, it) => s + Number(it.quantity || 0) * Number(it.unit_price || 0),
        0,
      );
      const names = form.items
        .map((it) => products.find((p) => p.id === it.product_id)?.name)
        .filter(Boolean);

      const sale = await base44.entities.Sale.create({
        code: genCode("SAL"),
        dispatch_id: form.dispatch_id || "",
        dispatch_code: form.dispatch_code || "",
        seller_type: form.seller_type,
        seller_name: isAgent ? myName : form.seller_name,
        client_id: form.client_id,
        client_name: client?.name || "",
        date: form.date,
        cash_amount: Number(form.cash_amount),
        credit_amount: credit,
        transfer_amount: Number(form.transfer_amount),
        transfer_proof_url: form.transfer_proof_url,
        total_amount: totalAmount,
        product_name:
          names.length > 1 ? `${names.length} items` : names[0] || "",
        quantity: totalQty,
        unit_price: 0,
        confirmation_status: "pending",
        transfer_status: Number(form.transfer_amount) > 0 ? "pending" : "none",
      });

      for (const it of form.items) {
        const p = products.find((x) => x.id === it.product_id);
        await base44.entities.SaleItem.create({
          sale_id: sale.id,
          product_id: it.product_id,
          product_name: p?.name || "",
          quantity: Number(it.quantity),
          unit_price: Number(it.unit_price),
          line_total: Number(it.quantity) * Number(it.unit_price),
        });
        await base44.entities.Product.update(p.id, {
          stock_quantity: Math.max(
            0,
            (p.stock_quantity || 0) - Number(it.quantity),
          ),
        });
      }
      if (credit > 0) {
        await base44.entities.Client.update(client.id, { balance: newBalance });
      }
      if (overLimit) {
        toast({
          title: "Warning",
          description: `Sale recorded — client credit limit exceeded. Balance now ${newBalance.toLocaleString()}.`,
          variant: "destructive",
        });
      } else {
        toast({ title: "Sale recorded" });
      }
      setOpen(false);
      setForm({
        seller_type: isAgent ? "agent" : "",
        seller_name: isAgent ? myName : "",
        client_id: "",
        dispatch_id: "",
        dispatch_code: "",
        date: today(),
        cash_amount: 0,
        credit_amount: 0,
        transfer_amount: 0,
        transfer_proof_url: "",
        items: [],
      });
      await load();
    } finally {
      setSaving(false);
    }
  };

  const confirmSale = async (sale) => {
    await base44.entities.Sale.update(sale.id, {
      confirmation_status: "confirmed",
    });
    await load();
  };
  const confirmTransfer = async (sale) => {
    await base44.entities.Sale.update(sale.id, {
      transfer_status: "confirmed",
    });
    await load();
  };
  const openItems = async (sale) => {
    const its = await base44.entities.SaleItem.filter({ sale_id: sale.id });
    setViewItems(its);
    setViewSale(sale);
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <div className="flex items-center gap-3">
          <BackButton />
          <h1 className="text-2xl font-semibold tracking-tight">Sales</h1>
        </div>
        <Button onClick={() => setOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" /> Record Sale
        </Button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2 sm:gap-3">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search by code, client, item, seller, status…"
          noMargin
        />
        <FilterSelect
          label="Confirmation"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: "pending", label: "Pending" },
            { value: "confirmed", label: "Confirmed" },
            { value: "disputed", label: "Disputed" },
          ]}
        />
        <FilterSelect
          label="Transfer"
          value={transferFilter}
          onChange={setTransferFilter}
          options={[
            { value: "none", label: "None" },
            { value: "pending", label: "Pending" },
            { value: "confirmed", label: "Confirmed" },
          ]}
        />
        <FilterSelect
          label="Seller"
          value={sellerFilter}
          onChange={setSellerFilter}
          options={[
            { value: "agent", label: "Agent" },
            { value: "individual_distributor", label: "Distributor" },
          ]}
        />
      </div>

      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Client</TableHead>
              <TableHead>Dispatch</TableHead>
              <TableHead>Items</TableHead>
              <TableHead>Total</TableHead>
              <TableHead>Cash</TableHead>
              <TableHead>Credit</TableHead>
              <TableHead>Transfer</TableHead>
              <TableHead>Confirmation</TableHead>
              <TableHead>Transfer Proof</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell
                  colSpan={12}
                  className="text-center text-muted-foreground py-8"
                >
                  Loading…
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={12}
                  className="text-center text-muted-foreground py-8"
                >
                  No sales recorded.
                </TableCell>
              </TableRow>
            ) : filtered.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={12}
                  className="text-center text-muted-foreground py-8"
                >
                  No results for "{query}".
                </TableCell>
              </TableRow>
            ) : (
              pageItems.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-mono text-xs">
                    {r.code || "—"}
                  </TableCell>
                  <TableCell>{r.date}</TableCell>
                  <TableCell className="font-medium">{r.client_name}</TableCell>
                  <TableCell className="font-mono text-xs">
                    {r.dispatch_code ||
                      dispatches.find((x) => x.id === r.dispatch_id)?.code ||
                      "—"}
                  </TableCell>
                  <TableCell>{r.product_name || "—"}</TableCell>
                  <TableCell>
                    {(r.total_amount || 0).toLocaleString()}
                  </TableCell>
                  <TableCell>{(r.cash_amount || 0).toLocaleString()}</TableCell>
                  <TableCell>
                    {(r.credit_amount || 0).toLocaleString()}
                  </TableCell>
                  <TableCell>
                    {(r.transfer_amount || 0).toLocaleString()}
                  </TableCell>
                  <TableCell>
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${statusColor[r.confirmation_status] || ""}`}
                    >
                      {r.confirmation_status}
                    </span>
                  </TableCell>
                  <TableCell>
                    {r.transfer_status === "pending" ? (
                      <span className="inline-flex items-center gap-1 text-xs text-amber-700">
                        <AlertTriangle className="h-3 w-3" /> pending
                      </span>
                    ) : r.transfer_status === "confirmed" ? (
                      <span className="inline-flex items-center gap-1 text-xs text-emerald-700">
                        <Check className="h-3 w-3" /> confirmed
                      </span>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <RowActions
                      items={[
                        {
                          label: "View items",
                          icon: <Eye className="h-4 w-4" />,
                          onClick: () => openItems(r),
                        },
                        ...(r.confirmation_status === "pending" && !isAgent
                          ? [
                              { divider: true },
                              {
                                label: "Confirm sale",
                                icon: <Check className="h-4 w-4" />,
                                onClick: () => confirmSale(r),
                              },
                            ]
                          : []),
                        ...(r.transfer_status === "pending" && !isAgent
                          ? [
                              { divider: true },
                              {
                                label: "Approve transfer proof",
                                icon: <AlertTriangle className="h-4 w-4" />,
                                onClick: () => confirmTransfer(r),
                              },
                            ]
                          : []),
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

      {/* Record sale */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Record Sale</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2 max-h-[65vh] overflow-y-auto">
            {!isAgent && (
              <>
                <div className="grid gap-1.5">
                  <Label>Seller (optional)</Label>
                  <select
                    className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                    value={form.seller_type}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        seller_type: e.target.value,
                        seller_name: "",
                      })
                    }
                  >
                    <option value="">None — unassigned</option>
                    <option value="agent">Sales Agent</option>
                    <option value="individual_distributor">
                      Individual Distributor
                    </option>
                  </select>
                </div>
                {form.seller_type === "agent" && (
                  <div className="grid gap-1.5">
                    <Label>Sales Agent</Label>
                    <select
                      className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                      value={form.seller_name}
                      onChange={(e) =>
                        setForm({ ...form, seller_name: e.target.value })
                      }
                    >
                      <option value="">Select agent</option>
                      {agents.map((a) => (
                        <option key={a.id} value={a.full_name || a.phone}>
                          {a.full_name || a.phone}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {form.seller_type === "individual_distributor" && (
                  <div className="grid gap-1.5">
                    <Label>Individual Distributor</Label>
                    <select
                      className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                      value={form.seller_name}
                      onChange={(e) =>
                        setForm({ ...form, seller_name: e.target.value })
                      }
                    >
                      <option value="">Select distributor</option>
                      {distributors.map((d) => (
                        <option key={d.id} value={d.name}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </>
            )}

            <div className="grid gap-1.5">
              <Label>Client</Label>
              <select
                className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                value={form.client_id}
                onChange={(e) =>
                  setForm({ ...form, client_id: e.target.value })
                }
              >
                <option value="">Select client</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.type})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-1.5">
              <Label>Dispatch (optional)</Label>
              <select
                className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                value={form.dispatch_id}
                onChange={(e) => {
                  const x = dispatches.find(
                    (d) => d.id === e.target.value,
                  );
                  setForm({
                    ...form,
                    dispatch_id: e.target.value,
                    dispatch_code: x?.code || "",
                  });
                }}
              >
                <option value="">No dispatch</option>
                {dispatches
                  .filter((x) => !x.is_closed && x.product_name)
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.code} — {x.product_name}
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
                      <Label className="text-xs">Unit Price</Label>
                      <Input
                        type="number"
                        value={it.unit_price}
                        onChange={(e) =>
                          updateItem(i, { unit_price: e.target.value })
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
                Payment Split (total for this sale)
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
                <div className="mt-3">
                  <ProofInput
                    label="Transfer Proof (link or file)"
                    value={form.transfer_proof_url}
                    onChange={(url) =>
                      setForm({ ...form, transfer_proof_url: url })
                    }
                  />
                </div>
              )}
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
              {saving ? "Saving…" : "Save Sale"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View items */}
      <Dialog open={!!viewSale} onOpenChange={(v) => !v && setViewSale(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              Sale Items — {viewSale?.client_name} ({viewSale?.date})
            </DialogTitle>
          </DialogHeader>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Qty</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Total</TableHead>
                </TableRow>
              </TableHeader>
            <TableBody>
              {viewItems.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="text-center text-muted-foreground py-4"
                  >
                    No items.
                  </TableCell>
                </TableRow>
              ) : (
                viewItems.map((it) => (
                  <TableRow key={it.id}>
                    <TableCell className="font-medium">
                      {it.product_name}
                    </TableCell>
                    <TableCell>{it.quantity}</TableCell>
                    <TableCell>
                      {(it.unit_price || 0).toLocaleString()}
                    </TableCell>
                    <TableCell>
                      {(
                        it.line_total ||
                        it.quantity * it.unit_price ||
                        0
                      ).toLocaleString()}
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
