import React, { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useSearchParams } from "react-router-dom";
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
import { Plus } from "lucide-react";
import usePagination, {
  matchesQuery,
} from "@/components/PaginationControls";
import SearchInput from "@/components/SearchInput";
import BackButton from "@/components/BackButton";

const today = () => new Date().toISOString().slice(0, 10);

export default function GroupTransfers() {
  const { user } = useAuth();
  const me = user?.full_name || user?.phone;
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const lockedDispatch = searchParams.get("dispatch") || "";
  const [rows, setRows] = useState([]);
  const [products, setProducts] = useState([]);
  const [agents, setAgents] = useState([]);
  const [dispatches, setDispatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    product_id: "",
    quantity: 0,
    selected: [],
    dispatch_id: "",
    dispatch_code: "",
    note: "",
    date: today(),
  });
  const [query, setQuery] = useState("");
  const filtered = useMemo(
    () =>
      rows.filter((r) =>
        matchesQuery(
          r,
          ["manager_name", "product_name", "agent_names", "note", "date"],
          query,
        ),
      ),
    [rows, query],
  );
  const { pageItems, Pag } = usePagination(filtered);

  const load = async () => {
    setLoading(true);
    try {
      const [g, p, u, dis] = await Promise.all([
        base44.entities.GroupTransfer.list("-created_date", 200),
        base44.entities.Product.list(),
        base44.entities.User.list().catch(() => []),
        base44.entities.Dispatch.list("-created_date", 200).catch(() => []),
      ]);
      setRows(g);
      setProducts(p);
      setAgents(u.filter((x) => x.role === "sales_agent"));
      setDispatches(dis);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const appliedDispatch = useMemo(() => {
    if (!lockedDispatch) return null;
    return dispatches.find((x) => x.id === lockedDispatch) || null;
  }, [dispatches, lockedDispatch]);

  useEffect(() => {
    if (!appliedDispatch) return;
    const selected = dispatches.find((x) => x.id === lockedDispatch);
    if (selected) {
      setForm((f) => ({
        ...f,
        dispatch_id: selected.id,
        dispatch_code: selected.code,
      }));
    }
  }, [appliedDispatch, dispatches, lockedDispatch]);

  const toggleAgent = (id) => {
    setForm((f) => ({
      ...f,
      selected: f.selected.includes(id)
        ? f.selected.filter((x) => x !== id)
        : [...f.selected, id],
    }));
  };

  const save = async () => {
    if (!form.product_id) {
      toast({ title: "Select a product", variant: "destructive" });
      return;
    }
    if (!form.selected.length) {
      toast({ title: "Select at least one agent", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const product = products.find((p) => p.id === form.product_id);
      const qty = Number(form.quantity);
      const names = form.selected
        .map((id) => agents.find((a) => a.id === id))
        .map((a) => a?.full_name || a?.phone)
        .filter(Boolean);
      await base44.entities.GroupTransfer.create({
        manager_id: user?.id || "",
        manager_name: me,
        product_id: form.product_id,
        product_name: product?.name || "",
        quantity: qty,
        agent_ids: form.selected.join(","),
        agent_names: names.join(", "),
        dispatch_id: form.dispatch_id || "",
        dispatch_code: form.dispatch_code || "",
        note: form.note,
        date: form.date,
      });
      // products leave main inventory
      await base44.entities.Product.update(product.id, {
        stock_quantity: Math.max(0, (product.stock_quantity || 0) - qty),
      });
      toast({ title: "Group movement recorded" });
      setOpen(false);
      setForm({
        product_id: "",
        quantity: 0,
        selected: [],
        dispatch_id: "",
        dispatch_code: "",
        note: "",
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
            Group Movements
          </h1>
        </div>
        <Button onClick={() => setOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" /> New Group Movement
        </Button>
      </div>
      <p className="text-sm text-muted-foreground mb-4">
        Assign products to a group of sales agents who will work and sell
        together as a team.
      </p>

      <SearchInput
        value={query}
        onChange={setQuery}
        placeholder="Search by manager, agents, product…"
      />

      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Manager</TableHead>
              <TableHead>Product</TableHead>
              <TableHead>Qty</TableHead>
              <TableHead>Agents</TableHead>
              <TableHead>Note</TableHead>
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
                  No group movements yet.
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
                  <TableCell className="font-medium">
                    {r.manager_name}
                  </TableCell>
                  <TableCell>{r.product_name}</TableCell>
                  <TableCell>{r.quantity}</TableCell>
                  <TableCell className="max-w-xs">{r.agent_names}</TableCell>
                  <TableCell className="max-w-xs">{r.note || "—"}</TableCell>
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
            <DialogTitle>New Group Movement</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2 max-h-[65vh] overflow-y-auto">
            <p className="text-sm text-muted-foreground">
              Manager: <b>{me}</b>
            </p>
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
            <div className="grid gap-1.5">
              <Label>Quantity</Label>
              <Input
                type="number"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
              />
            </div>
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
            <div className="grid gap-1.5">
              <Label>Dispatch {lockedDispatch ? "" : "(optional)"}</Label>
              <select
                className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                value={form.dispatch_id}
                disabled={!!lockedDispatch}
                onChange={(e) => {
                  const x = dispatches.find((d) => d.id === e.target.value);
                  setForm({
                    ...form,
                    dispatch_id: e.target.value,
                    dispatch_code: x?.code || "",
                  });
                }}
              >
                <option value="">
                  {lockedDispatch
                    ? "Dispatch locked for this movement"
                    : "No dispatch"}
                </option>
                {dispatches
                  .filter(
                    (x) =>
                      !x.is_closed || x.id === (appliedDispatch?.id || ""),
                  )
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.code} — {x.manager_name}
                    </option>
                  ))}
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label>Note</Label>
              <Input
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                placeholder="Group purpose / target"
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
    </div>
  );
}
