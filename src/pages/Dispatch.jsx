import React, { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useNavigate } from "react-router-dom";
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
import {
  Plus,
  Eye,
  Check,
  X,
  CheckCircle2,
  Trash2,
  Lock,
  LockOpen,
} from "lucide-react";
import usePagination, {
  matchesQuery,
} from "@/components/PaginationControls";
import SearchInput from "@/components/SearchInput";
import FilterSelect from "@/components/FilterSelect";
import BackButton from "@/components/BackButton";
import RowActions from "@/components/RowActions";

const today = () => new Date().toISOString().slice(0, 10);
const genCode = (p) =>
  `${p}-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.random().toString(36).toUpperCase().slice(2, 6)}`;

const statusColor = {
  pending: "bg-amber-100 text-amber-800",
  accepted: "bg-blue-100 text-blue-800",
  rejected: "bg-red-100 text-red-800",
  completed: "bg-emerald-100 text-emerald-800",
};

const emptyForm = () => ({
  type: "in_house",
  distributor_id: "",
  manager_id: "",
  selected: [],
  items: [],
  payment_method: "cash",
  cash_amount: 0,
  credit_amount: 0,
  transfer_reference: "",
  proof_url: "",
  note: "",
  date: today(),
});

export default function Dispatch() {
  const { user } = useAuth();
  const role = user?.role || "admin";
  const me = user?.full_name || user?.phone;
  const canCreate = ["admin", "store_manager"].includes(role);
  const { toast } = useToast();
  const [rows, setRows] = useState([]);
  const [products, setProducts] = useState([]);
  const [users, setUsers] = useState([]);
  const [distributors, setDistributors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [methodFilter, setMethodFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const navigate = useNavigate();

  const filtered = useMemo(() => {
    let list = rows.filter((r) =>
      matchesQuery(
        r,
        [
          "code",
          "from_name",
          "manager_name",
          "distributor_name",
          "agent_names",
          "product_name",
          "payment_method",
          "status",
          "type",
          "note",
        ],
        query,
        {
          status: statusFilter,
          payment_method: methodFilter,
          type: typeFilter,
        },
      ),
    );
    // Filtering by payment amount mirrors the goods-receipts pattern.
    if (methodFilter === "cash")
      list = list.filter((r) => (r.cash_amount || 0) > 0);
    if (methodFilter === "credit")
      list = list.filter((r) => (r.credit_amount || 0) > 0);
    return list;
  }, [rows, query, statusFilter, methodFilter, typeFilter]);
  const { pageItems, Pag } = usePagination(filtered);

  const load = async () => {
    setLoading(true);
    try {
      const [d, p, u, dist] = await Promise.all([
        base44.entities.Dispatch.list("-created_date", 200),
        base44.entities.Product.list(),
        base44.entities.User.list().catch(() => []),
        base44.entities.IndividualDistributor.list(),
      ]);
      let list = d;
      if (role === "sales_agent")
        list = d.filter((x) =>
          (x.agent_ids || "").split(",").includes(user.id),
        );
      else if (role === "sales_manager")
        list = d.filter(
          (x) => x.manager_id === user.id || x.from_user_id === user.id,
        );
      setRows(list);
      setProducts(p);
      setUsers(u);
      setDistributors(dist);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const managers = users.filter((u) => u.role === "sales_manager");
  const agents = users.filter((u) => u.role === "sales_agent");

  const toggleAgent = (id) =>
    setForm((f) => ({
      ...f,
      selected: f.selected.includes(id)
        ? f.selected.filter((x) => x !== id)
        : [...f.selected, id],
    }));

  const addItem = () =>
    setForm((f) => ({
      ...f,
      items: [...f.items, { product_id: "", quantity: 0 }],
    }));
  const updateItem = (i, patch) =>
    setForm((f) => ({
      ...f,
      items: f.items.map((it, j) => (j === i ? { ...it, ...patch } : it)),
    }));
  const removeItem = (i) =>
    setForm((f) => ({ ...f, items: f.items.filter((_, j) => j !== i) }));

  const unitOf = (p) =>
    `${p.unit_size && p.unit_size !== 1 ? p.unit_size + " " : ""}${p.unit_type || "piece"}`;

  const save = async () => {
    if (form.type === "in_house") {
      if (!form.manager_id) {
        toast({ title: "Select a sales manager", variant: "destructive" });
        return;
      }
      if (!form.selected.length) {
        toast({
          title: "Select at least one sales agent",
          variant: "destructive",
        });
        return;
      }
    } else {
      if (!form.distributor_id) {
        toast({
          title: "Select an individual distributor",
          variant: "destructive",
        });
        return;
      }
    }
    const validItems = form.items.filter(
      (it) => it.product_id && Number(it.quantity) > 0,
    );
    if (!validItems.length) {
      toast({ title: "Add at least one product line", variant: "destructive" });
      return;
    }
    if (
      form.type === "individual" &&
      form.payment_method === "transfer" &&
      !form.transfer_reference
    ) {
      toast({
        title: "Transfer requires a transaction number",
        variant: "destructive",
      });
      return;
    }
    if (
      form.type === "individual" &&
      form.payment_method === "transfer" &&
      !form.proof_url
    ) {
      toast({ title: "Transfer requires proof", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const manager = users.find((u) => u.id === form.manager_id);
      const chosenAgents = form.selected
        .map((id) => users.find((u) => u.id === id))
        .filter(Boolean);
      const agentNames = chosenAgents.map((u) => u.full_name || u.phone);
      const distributor = distributors.find(
        (x) => x.id === form.distributor_id,
      );
      const itemRows = validItems.map((it) => ({
        product: products.find((p) => p.id === it.product_id),
        quantity: Math.round(Number(it.quantity)),
      }));
      const totalQty = itemRows.reduce((a, x) => a + x.quantity, 0);
      const code = genCode("DCH");
      const productSummary =
        itemRows.length === 1
          ? itemRows[0].product?.name || ""
          : `${itemRows.length} products`;
      const dispatch = await base44.entities.Dispatch.create({
        code,
        from_user_id: user.id,
        from_name: me,
        from_type: role === "store_manager" ? "store_manager" : "admin",
        type: form.type,
        distributor_id: form.type === "individual" ? form.distributor_id : "",
        distributor_name:
          form.type === "individual" ? distributor?.name || "" : "",
        manager_id: form.type === "in_house" ? form.manager_id : "",
        manager_name:
          form.type === "in_house"
            ? manager?.full_name || manager?.phone || ""
            : "",
        manager_type: "sales_manager",
        agent_ids: form.type === "in_house" ? form.selected.join(",") : "",
        agent_names: form.type === "in_house" ? agentNames.join(", ") : "",
        product_count: itemRows.length,
        product_name: productSummary,
        unit: itemRows[0].product ? unitOf(itemRows[0].product) : "",
        quantity: totalQty,
        payment_method:
          form.type === "individual" ? form.payment_method : "",
        cash_amount:
          form.type === "individual" ? Number(form.cash_amount) : 0,
        credit_amount:
          form.type === "individual" ? Number(form.credit_amount) : 0,
        transfer_reference:
          form.type === "individual" ? form.transfer_reference : "",
        proof_url: form.type === "individual" ? form.proof_url : "",
        status: "pending",
        validated: false,
        is_closed: false,
        note: form.note,
        date: form.date,
      });
      for (const it of itemRows) {
        await base44.entities.DispatchItem.create({
          dispatch_id: dispatch.id,
          dispatch_code: dispatch.code,
          product_id: it.product.id,
          product_name: it.product.name,
          unit: unitOf(it.product),
          quantity: it.quantity,
        });
        await base44.entities.Product.update(it.product.id, {
          stock_quantity: Math.max(
            0,
            (it.product.stock_quantity || 0) - it.quantity,
          ),
        });
        await base44.entities.StockAdjustment.create({
          product_id: it.product.id,
          product_name: it.product.name,
          quantity_change: -it.quantity,
          reason: "transfer_out",
          source: `Dispatch ${dispatch.code}`,
          reference: me,
          date: form.date,
          created_by_name: me,
        });
      }
      toast({ title: `Dispatch ${code} created` });
      setOpen(false);
      setForm(emptyForm());
      await load();
    } finally {
      setSaving(false);
    }
  };

  const setStatus = async (d, status) => {
    await base44.entities.Dispatch.update(d.id, { status });
    await load();
  };

  const canToggleClosed = (d) =>
    ["admin", "store_manager"].includes(role) &&
    (d.status === "accepted" || d.status === "completed");

  const toggleClosed = async (d) => {
    const closing = !d.is_closed;
    await base44.entities.Dispatch.update(d.id, {
      is_closed: closing,
      closed_by: closing ? me : "",
      closed_at: closing ? today() : "",
    });
    toast({
      title: `Dispatch ${d.code} ${closing ? "closed" : "reopened"}`,
    });
    await load();
  };

  const isPartOf = (d) =>
    (d.agent_ids || "").split(",").includes(user.id) ||
    (role === "sales_manager" && d.manager_id === user.id);

  const canAccept = (d) => {
    if (d.status !== "pending") return false;
    if (role === "sales_agent") return isPartOf(d);
    if (role === "sales_manager") return d.manager_id === user.id;
    return true;
  };
  const canComplete = (d) =>
    d.status === "accepted" &&
    (["admin", "store_manager"].includes(role) ||
      (role === "sales_manager" && d.manager_id === user.id));

  const roleLabel = {
    admin: "Admin",
    owner: "Owner",
    sales_manager: "Sales Manager",
    store_manager: "Store Manager",
    sales_agent: "Sales Agent",
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <div className="flex items-center gap-3">
          <BackButton />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Dispatch Management
            </h1>
            <p className="text-sm text-muted-foreground">
              In-house dispatches send products to a sales team (manager +
              agents); individual dispatches go to one distributor. Store
              managers and admins create, validate and close dispatches. The
              dispatch code is the source of truth for sales, returns,
              disputes, reports, group movements and payments.
            </p>
          </div>
        </div>
        {canCreate && (
          <Button onClick={() => setOpen(true)} className="gap-2">
            <Plus className="h-4 w-4" /> New Dispatch
          </Button>
        )}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2 sm:gap-3">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search by code, manager, agents, products…"
          noMargin
        />
        <FilterSelect
          label="Status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: "pending", label: "Pending" },
            { value: "accepted", label: "Accepted" },
            { value: "rejected", label: "Rejected" },
            { value: "completed", label: "Completed" },
          ]}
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
        <FilterSelect
          label="Type"
          value={typeFilter}
          onChange={setTypeFilter}
          options={[
            { value: "in_house", label: "In-house" },
            { value: "individual", label: "Individual" },
          ]}
        />
      </div>

      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Created By</TableHead>
              <TableHead>Target</TableHead>
              <TableHead>Agents</TableHead>
              <TableHead>Products</TableHead>
              <TableHead>Qty</TableHead>
              <TableHead>Method</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell
                  colSpan={11}
                  className="text-center text-muted-foreground py-8"
                >
                  Loading…
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={11}
                  className="text-center text-muted-foreground py-8"
                >
                  No dispatches yet.
                </TableCell>
              </TableRow>
            ) : filtered.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={11}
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
                  <TableCell>
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                        r.type === "individual"
                          ? "bg-violet-100 text-violet-800"
                          : "bg-sky-100 text-sky-800"
                      }`}
                    >
                      {r.type === "individual" ? "Individual" : "In-house"}
                    </span>
                  </TableCell>
                  <TableCell className="max-w-[10rem]">
                    {r.from_name}{" "}
                    <span className="text-xs text-muted-foreground">
                      ({roleLabel[r.from_type] || r.from_type})
                    </span>
                  </TableCell>
                  <TableCell className="font-medium max-w-[10rem]">
                    {r.type === "individual"
                      ? r.distributor_name || "—"
                      : r.manager_name || "—"}
                  </TableCell>
                  <TableCell className="max-w-xs">
                    {r.type === "individual"
                      ? "Distributor dispatch"
                      : r.agent_names || "—"}
                  </TableCell>
                  <TableCell className="max-w-xs">
                    {r.product_name || "—"}
                    {r.product_count > 1 ? (
                      <span className="block text-xs text-muted-foreground">
                        {r.product_count} lines
                      </span>
                    ) : (
                      <span className="block text-xs text-muted-foreground">
                        {r.unit ? `· ${r.unit}` : ""}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>{r.quantity || 0}</TableCell>
                  <TableCell>{r.type === "individual" ? r.payment_method || "—" : "—"}</TableCell>
                  <TableCell>
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${statusColor[r.status] || ""}`}
                    >
                      {r.status}
                    </span>
                    {r.status === "accepted" || r.status === "completed" ? (
                      <span
                        className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                          r.is_closed
                            ? "bg-zinc-200 text-zinc-600"
                            : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        {r.is_closed ? "Closed" : "Open"}
                      </span>
                    ) : null}
                    {["admin", "store_manager"].includes(role) &&
                    !r.validated ? (
                      <span className="block text-xs text-amber-600">
                        Needs validation
                      </span>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-right">
                    <RowActions
                      items={[
                        {
                          label: "View details",
                          icon: <Eye className="h-4 w-4" />,
                          onClick: () => navigate(`/dispatch/${r.id}`),
                        },
                        ...(canAccept(r)
                          ? [
                              { divider: true },
                              {
                                label: "Accept",
                                icon: <Check className="h-4 w-4" />,
                                onClick: () => setStatus(r, "accepted"),
                              },
                              {
                                label: "Reject",
                                icon: <X className="h-4 w-4" />,
                                destructive: true,
                                onClick: () => setStatus(r, "rejected"),
                              },
                            ]
                          : []),
                        ...(canComplete(r)
                          ? [
                              { divider: true },
                              {
                                label: "Mark Completed",
                                icon: <CheckCircle2 className="h-4 w-4" />,
                                onClick: () => setStatus(r, "completed"),
                              },
                            ]
                          : []),
                        ...(canToggleClosed(r)
                          ? [
                              { divider: true },
                              {
                                label: r.is_closed
                                  ? "Reopen"
                                  : "Close dispatch",
                                icon: r.is_closed ? (
                                  <LockOpen className="h-4 w-4" />
                                ) : (
                                  <Lock className="h-4 w-4" />
                                ),
                                onClick: () => toggleClosed(r),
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

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>New Dispatch</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2 max-h-[65vh] overflow-y-auto">
            <p className="text-sm text-muted-foreground">
              Created by: <b>{me}</b> ({roleLabel[role]}) — dispatch links to a
              unique code that sales, returns, disputes, reports, group
              movements and payments will reference.
            </p>

            <div className="grid gap-1.5">
              <Label>Dispatch Type</Label>
              <select
                className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                value={form.type}
                onChange={(e) =>
                  setForm({ ...form, type: e.target.value })
                }
              >
                <option value="in_house">In-house (sales team)</option>
                <option value="individual">
                  Individual (single distributor)
                </option>
              </select>
              <p className="text-xs text-muted-foreground">
                {form.type === "in_house"
                  ? "In-house: assign a sales manager and sales agents to receive the products."
                  : "Individual: the whole dispatch goes to one individual distributor."}
              </p>
            </div>

            {form.type === "individual" ? (
              <div className="grid gap-1.5">
                <Label>Individual Distributor *</Label>
                <select
                  className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                  value={form.distributor_id}
                  onChange={(e) =>
                    setForm({ ...form, distributor_id: e.target.value })
                  }
                >
                  <option value="">Select distributor</option>
                  {distributors.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name} — {x.phone}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <>
                <div className="grid gap-1.5">
                  <Label>Sales Manager *</Label>
                  <select
                    className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                    value={form.manager_id}
                    onChange={(e) =>
                      setForm({ ...form, manager_id: e.target.value })
                    }
                  >
                    <option value="">Select sales manager</option>
                    {managers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.full_name || u.phone}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-1.5">
                  <Label>Sales Agents * (assigned to the manager)</Label>
                  <div className="grid gap-2 max-h-44 overflow-y-auto rounded-md border p-3">
                    {agents.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        No sales agents found.
                      </p>
                    ) : (
                      agents.map((a) => (
                        <label
                          key={a.id}
                          className="flex items-center gap-2 text-sm"
                        >
                          <input
                            type="checkbox"
                            checked={form.selected.includes(a.id)}
                            onChange={() => toggleAgent(a.id)}
                          />
                          {a.full_name || a.phone}
                        </label>
                      ))
                    )}
                  </div>
                </div>
              </>
            )}

            <div>
              <div className="flex items-center justify-between mb-2">
                <Label>Products *</Label>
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
                        onChange={(e) =>
                          updateItem(i, { product_id: e.target.value })
                        }
                      >
                        <option value="">Select</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} (stock {p.stock_quantity || 0})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-4 md:col-span-3 grid gap-1">
                      <Label className="text-xs">Qty</Label>
                      <Input
                        type="number"
                        value={it.quantity}
                        onChange={(e) =>
                          updateItem(i, { quantity: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-span-4 md:col-span-3 flex justify-end">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9"
                        title="Remove line"
                        onClick={() => removeItem(i)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {form.type === "individual" && (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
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
                          setForm({
                            ...form,
                            cash_amount: Number(e.target.value),
                          })
                        }
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label>Credit Amount</Label>
                      <Input
                        type="number"
                        value={form.credit_amount}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            credit_amount: Number(e.target.value),
                          })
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
                      />
                    </div>
                    <ProofInput
                      label="Transfer Proof (receipt / slip — link or file)"
                      value={form.proof_url}
                      onChange={(url) => setForm({ ...form, proof_url: url })}
                    />
                  </>
                )}
              </>
            )}
            <div className="grid gap-1.5">
              <Label>Note</Label>
              <Input
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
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
              {saving ? "Saving…" : "Create Dispatch"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}