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
import { Plus, Eye, Check, X, CheckCircle2 } from "lucide-react";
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

export default function Dispatch() {
  const { user } = useAuth();
  const role = user?.role || "admin";
  const me = user?.full_name || user?.phone;
  const canCreate = ["admin", "sales_manager", "store_manager"].includes(role);
  const isAgent = role === "sales_agent";
  const { toast } = useToast();
  const [rows, setRows] = useState([]);
  const [products, setProducts] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    is_group: false,
    to_user_id: "",
    to_type: "sales_agent",
    product_id: "",
    quantity: 0,
    payment_method: "cash",
    cash_amount: 0,
    credit_amount: 0,
    transfer_reference: "",
    proof_url: "",
    note: "",
    date: today(),
    selected: [],
  });
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [methodFilter, setMethodFilter] = useState("");
  const navigate = useNavigate();
  const filtered = useMemo(
    () =>
      rows.filter((r) =>
        matchesQuery(
          r,
          [
            "code",
            "from_name",
            "to_name",
            "agent_names",
            "product_name",
            "payment_method",
            "status",
            "note",
          ],
          query,
          {
            status: statusFilter,
            is_group: typeFilter,
            payment_method: methodFilter,
          },
        ),
      ),
    [rows, query, statusFilter, typeFilter, methodFilter],
  );
  const { pageItems, Pag } = usePagination(filtered);

  const load = async () => {
    setLoading(true);
    try {
      const [d, p, u] = await Promise.all([
        base44.entities.Dispatch.list("-created_date", 200),
        base44.entities.Product.list(),
        base44.entities.User.list().catch(() => []),
      ]);
      let list = d;
      if (isAgent)
        list = d.filter(
          (x) =>
            x.to_user_id === user.id ||
            (x.agent_ids || "").split(",").includes(user.id),
        );
      else if (role === "sales_manager" || role === "store_manager")
        list = d.filter(
          (x) =>
            x.from_user_id === user.id ||
            x.to_user_id === user.id ||
            (x.agent_ids || "").split(",").includes(user.id),
        );
      setRows(list);
      setProducts(p);
      setUsers(u);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const recipients = users.filter(
    (u) =>
      u.role === "sales_manager" ||
      u.role === "sales_agent" ||
      u.role === "store_manager",
  );
  const agents = users.filter((u) => u.role === "sales_agent");

  const toggleAgent = (id) =>
    setForm((f) => ({
      ...f,
      selected: f.selected.includes(id)
        ? f.selected.filter((x) => x !== id)
        : [...f.selected, id],
    }));

  const save = async () => {
    if (!form.product_id) {
      toast({ title: "Select a product", variant: "destructive" });
      return;
    }
    const qty = Number(form.quantity);
    if (!qty) {
      toast({ title: "Enter a quantity", variant: "destructive" });
      return;
    }
    if (form.is_group && !form.selected.length) {
      toast({ title: "Select at least one agent", variant: "destructive" });
      return;
    }
    if (!form.is_group && !form.to_user_id) {
      toast({ title: "Select a recipient", variant: "destructive" });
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
      const unit = product
        ? `${product.unit_size && product.unit_size !== 1 ? product.unit_size + " " : ""}${product.unit_type || "piece"}`
        : "";
      const toUser = users.find((u) => u.id === form.to_user_id);
      const chosenAgents = form.is_group
        ? form.selected
            .map((id) => users.find((u) => u.id === id))
            .filter(Boolean)
        : [];
      const agentNames = chosenAgents.map((u) => u.full_name || u.phone);
      const dispatch = await base44.entities.Dispatch.create({
        code: genCode("DCH"),
        from_user_id: user.id,
        from_name: me,
        from_type:
          role === "sales_manager"
            ? "sales_manager"
            : role === "store_manager"
              ? "store_manager"
              : "admin",
        to_user_id: form.is_group ? "" : form.to_user_id,
        to_name: form.is_group
          ? "Group"
          : toUser?.full_name || toUser?.phone || "",
        to_type: form.to_type,
        is_group: form.is_group,
        agent_ids: form.is_group ? form.selected.join(",") : "",
        agent_names: form.is_group ? agentNames.join(", ") : "",
        product_id: form.product_id,
        product_name: product?.name || "",
        unit,
        quantity: qty,
        payment_method: form.payment_method,
        cash_amount: Number(form.cash_amount),
        credit_amount: Number(form.credit_amount),
        transfer_reference: form.transfer_reference,
        proof_url: form.proof_url,
        status: "pending",
        note: form.note,
        date: form.date,
      });
      await base44.entities.Product.update(product.id, {
        stock_quantity: Math.max(0, (product.stock_quantity || 0) - qty),
      });
      await base44.entities.StockAdjustment.create({
        product_id: product.id,
        product_name: product.name,
        quantity_change: -qty,
        reason: "transfer_out",
        source: `Dispatch ${dispatch.code}`,
        reference: me,
        date: form.date,
        created_by_name: me,
      });
      if (form.is_group) {
        await base44.entities.GroupTransfer.create({
          dispatch_id: dispatch.id,
          manager_id: user.id,
          manager_name: me,
          product_id: product.id,
          product_name: product.name,
          quantity: qty,
          agent_ids: form.selected.join(","),
          agent_names: agentNames.join(", "),
          note: form.note,
          date: form.date,
        });
      }
      toast({ title: "Dispatch created" });
      setOpen(false);
      setForm({
        is_group: false,
        to_user_id: "",
        to_type: "sales_agent",
        product_id: "",
        quantity: 0,
        payment_method: "cash",
        cash_amount: 0,
        credit_amount: 0,
        transfer_reference: "",
        proof_url: "",
        note: "",
        date: today(),
        selected: [],
      });
      await load();
    } finally {
      setSaving(false);
    }
  };

  const setStatus = async (d, status) => {
    await base44.entities.Dispatch.update(d.id, { status });
    await load();
  };

  const canAccept = (d) => {
    if (d.status !== "pending") return false;
    if (isAgent)
      return (
        d.to_user_id === user.id ||
        (d.agent_ids || "").split(",").includes(user.id)
      );
    if (role === "sales_manager" || role === "store_manager")
      return (
        d.to_user_id === user.id ||
        d.from_user_id === user.id ||
        (d.agent_ids || "").split(",").includes(user.id)
      );
    return true;
  };
  const canComplete = (d) => d.status === "accepted" && !isAgent;

  const toLabel = (d) =>
    d.is_group
      ? `Group: ${d.agent_names || "—"}`
      : `${d.to_name || "—"} (${d.to_type || ""})`;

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
              Distribute stock to sales managers and agents; track sales,
              returns and disputes per dispatch.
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
          placeholder="Search by code, party, product, status…"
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
          label="Type"
          value={typeFilter}
          onChange={setTypeFilter}
          options={[
            { value: "true", label: "Group" },
            { value: "false", label: "Individual" },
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
      </div>

      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>From</TableHead>
              <TableHead>To</TableHead>
              <TableHead>Product</TableHead>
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
                  colSpan={9}
                  className="text-center text-muted-foreground py-8"
                >
                  Loading…
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={9}
                  className="text-center text-muted-foreground py-8"
                >
                  No dispatches yet.
                </TableCell>
              </TableRow>
            ) : filtered.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={9}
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
                    {r.from_name}{" "}
                    <span className="text-xs text-muted-foreground">
                      ({r.from_type})
                    </span>
                  </TableCell>
                  <TableCell className="max-w-xs">{toLabel(r)}</TableCell>
                  <TableCell>
                    {r.product_name}{" "}
                    <span className="text-xs text-muted-foreground">
                      {r.unit ? `· ${r.unit}` : ""}
                    </span>
                  </TableCell>
                  <TableCell>{r.quantity}</TableCell>
                  <TableCell>{r.payment_method}</TableCell>
                  <TableCell>
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${statusColor[r.status] || ""}`}
                    >
                      {r.status}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <RowActions
                      items={[
                        {
                          label: "View",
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
            <DialogTitle>New Dispatch</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2 max-h-[65vh] overflow-y-auto">
            <p className="text-sm text-muted-foreground">
              From: <b>{me}</b> (
              {role === "sales_manager"
                ? "Sales Manager"
                : role === "store_manager"
                  ? "Store Manager"
                  : "Admin"})
            </p>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.is_group}
                onChange={(e) =>
                  setForm({ ...form, is_group: e.target.checked })
                }
              />
              Group dispatch (assign to multiple sales agents)
            </label>
            {form.is_group ? (
              <div className="grid gap-1.5">
                <Label>Sales Agents (group)</Label>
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
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label>Recipient</Label>
                  <select
                    className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                    value={form.to_user_id}
                    onChange={(e) => {
                      const u = users.find((x) => x.id === e.target.value);
                      setForm({
                        ...form,
                        to_user_id: e.target.value,
                        to_type:
                          u?.role === "sales_manager"
                            ? "sales_manager"
                            : u?.role === "store_manager"
                              ? "store_manager"
                              : "sales_agent",
                      });
                    }}
                  >
                    <option value="">Select user</option>
                    {recipients.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.full_name || u.phone} ({u.role})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid gap-1.5">
                  <Label>Recipient Type</Label>
                  <select
                    className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                    value={form.to_type}
                    onChange={(e) =>
                      setForm({ ...form, to_type: e.target.value })
                    }
                  >
                    <option value="sales_manager">Sales Manager</option>
                    <option value="store_manager">Store Manager</option>
                    <option value="sales_agent">Sales Agent</option>
                  </select>
                </div>
              </div>
            )}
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
                    {p.name} (stock {p.stock_quantity || 0})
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
