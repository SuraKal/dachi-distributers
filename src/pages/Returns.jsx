import React, { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/use-toast";
import { notifyStoreManagers } from "@/lib/notify";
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
import FilterSelect from "@/components/FilterSelect";
import BackButton from "@/components/BackButton";

const today = () => new Date().toISOString().slice(0, 10);

export default function Returns() {
  const { toast } = useToast();
  const [rows, setRows] = useState([]);
  const [products, setProducts] = useState([]);
  const [users, setUsers] = useState([]);
  const [dispatches, setDispatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    from_user_id: "",
    from_type: "sales_agent",
    to_user_id: "",
    to_type: "admin",
    product_id: "",
    quantity: 0,
    reason: "",
    dispatch_id: "",
    dispatch_code: "",
    date: today(),
  });
  const [query, setQuery] = useState("");
  const [fromTypeFilter, setFromTypeFilter] = useState("");
  const [toTypeFilter, setToTypeFilter] = useState("");
  const filtered = useMemo(
    () =>
      rows.filter((r) =>
        matchesQuery(
          r,
          ["from_name", "to_name", "product_name", "reason", "date"],
          query,
          { from_type: fromTypeFilter, to_type: toTypeFilter },
        ),
      ),
    [rows, query, fromTypeFilter, toTypeFilter],
  );
  const { pageItems, Pag } = usePagination(filtered);

  const load = async () => {
    setLoading(true);
    try {
      const [r, p, u, dis] = await Promise.all([
        base44.entities.Return.list("-created_date", 200),
        base44.entities.Product.list(),
        base44.entities.User.list().catch(() => []),
        base44.entities.Dispatch.list("-created_date", 200),
      ]);
      setRows(r);
      setProducts(p);
      setUsers(u);
      setDispatches(dis);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const userName = (id) => {
    const u = users.find((x) => x.id === id);
    return u?.full_name || u?.phone || "";
  };

  const save = async () => {
    if (!form.product_id) {
      toast({ title: "Select a product", variant: "destructive" });
      return;
    }
    if (!form.from_user_id || !form.to_user_id) {
      toast({ title: "Select from and to users", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const product = products.find((p) => p.id === form.product_id);
      const qty = Number(form.quantity);
      const payload = {
        from_user_id: form.from_user_id,
        from_name: userName(form.from_user_id),
        from_type: form.from_type,
        to_user_id: form.to_user_id,
        to_name: userName(form.to_user_id),
        to_type: form.to_type,
        product_id: form.product_id,
        product_name: product?.name || "",
        quantity: qty,
        reason: form.reason,
        dispatch_id: form.dispatch_id || "",
        dispatch_code: form.dispatch_code || "",
        date: form.date,
      };
      await base44.entities.Return.create(payload);
      if (payload.dispatch_code) {
        await notifyStoreManagers(users, {
          type: "return_recorded",
          title: `Return on ${payload.dispatch_code}`,
          message: `Return of ${qty} ${product?.name || ""} recorded on ${payload.dispatch_code} — pending validation.`,
          dispatch_id: payload.dispatch_id,
          dispatch_code: payload.dispatch_code,
        });
      }
      if (form.to_type === "admin" || form.to_type === "store_manager") {
        await base44.entities.Product.update(product.id, {
          stock_quantity: (product.stock_quantity || 0) + qty,
        });
      }
      toast({ title: "Return recorded" });
      setOpen(false);
      setForm({
        from_user_id: "",
        from_type: "sales_agent",
        to_user_id: "",
        to_type: "admin",
        product_id: "",
        quantity: 0,
reason: "",
        dispatch_id: "",
        dispatch_code: "",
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
          <h1 className="text-2xl font-semibold tracking-tight">Returns</h1>
        </div>
        <Button onClick={() => setOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" /> Record Return
        </Button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2 sm:gap-3">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search by from/to, product or reason…"
          noMargin
        />
        <FilterSelect
          label="From"
          value={fromTypeFilter}
          onChange={setFromTypeFilter}
          options={[
            { value: "admin", label: "Admin" },
            { value: "store_manager", label: "Store Manager" },
            { value: "sales_manager", label: "Sales Manager" },
            { value: "sales_agent", label: "Sales Agent" },
            { value: "individual_distributor", label: "Distributor" },
          ]}
        />
        <FilterSelect
          label="To"
          value={toTypeFilter}
          onChange={setToTypeFilter}
          options={[
            { value: "admin", label: "Admin" },
            { value: "store_manager", label: "Store Manager" },
            { value: "sales_manager", label: "Sales Manager" },
            { value: "sales_agent", label: "Sales Agent" },
            { value: "individual_distributor", label: "Distributor" },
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
              <TableHead>Dispatch</TableHead>
              <TableHead>Product</TableHead>
              <TableHead>Qty</TableHead>
              <TableHead>Reason</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="text-center text-muted-foreground py-8"
                >
                  Loading…
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="text-center text-muted-foreground py-8"
                >
                  No returns recorded.
                </TableCell>
              </TableRow>
            ) : filtered.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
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
                  <TableCell className="font-mono text-xs">
{r.dispatch_code ||
                    dispatches.find((x) => x.id === r.dispatch_id)?.code ||
                    "—"}
                  </TableCell>
                  <TableCell>{r.product_name}</TableCell>
                  <TableCell>{r.quantity}</TableCell>
                  <TableCell className="max-w-xs">{r.reason}</TableCell>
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
            <DialogTitle>Record Return</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2 max-h-[65vh] overflow-y-auto">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label>From User</Label>
                <select
                  className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                  value={form.from_user_id}
                  onChange={(e) =>
                    setForm({ ...form, from_user_id: e.target.value })
                  }
                >
                  <option value="">Select user</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name || u.phone}
                    </option>
                  ))}
                </select>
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
                  <option value="store_manager">Store Manager</option>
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
                <Label>To User</Label>
                <select
                  className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                  value={form.to_user_id}
                  onChange={(e) =>
                    setForm({ ...form, to_user_id: e.target.value })
                  }
                >
                  <option value="">Select user</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name || u.phone}
                    </option>
                  ))}
                </select>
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
                  <option value="admin">Admin</option>
                  <option value="store_manager">Store Manager</option>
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
                  .filter((x) => !x.is_closed)
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.code} — {x.product_name}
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
              <Label>Reason</Label>
              <Input
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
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
