import React, { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/use-toast";
import { notifyStoreManagers, notifyUser } from "@/lib/notify";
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
import { Plus, Check, X, Eye } from "lucide-react";
import usePagination, {
  matchesQuery,
} from "@/components/PaginationControls";
import SearchInput from "@/components/SearchInput";
import FilterSelect from "@/components/FilterSelect";
import BackButton from "@/components/BackButton";
import { useAuth } from "@/lib/AuthContext";
import { accessibleDispatches } from "@/lib/dispatchAccess";

const today = () => new Date().toISOString().slice(0, 10);

const blankLines = () => [{ product_id: "", quantity: 0, reason: "" }];

export default function Returns() {
  const { toast } = useToast();
  const { user } = useAuth();
  const role = user?.role || "admin";
  const [searchParams] = useSearchParams();
  const lockedDispatch = searchParams.get("dispatch") || "";
  const canApprove = ["admin", "owner", "store_manager"].includes(role);
  const [rows, setRows] = useState([]);
  const [allReturns, setAllReturns] = useState([]);
  const [products, setProducts] = useState([]);
  const [users, setUsers] = useState([]);
  const [dispatches, setDispatches] = useState([]);
  const [dispatchItems, setDispatchItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [working, setWorking] = useState(""); // return id being approved/rejected
  const [viewing, setViewing] = useState(null); // return being viewed
  const [rejecting, setRejecting] = useState(null); // return being rejected
  const [rejectReason, setRejectReason] = useState("");
  const [form, setForm] = useState({
    dispatch_id: "",
    dispatch_code: "",
    lines: blankLines(),
    date: today(),
  });
  const [query, setQuery] = useState("");
  const [fromTypeFilter, setFromTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const filtered = useMemo(
    () =>
      rows.filter((r) =>
        matchesQuery(
          r,
          ["from_name", "product_name", "reason", "date", "dispatch_code"],
          query,
          { from_type: fromTypeFilter, status: statusFilter },
        ),
      ),
    [rows, query, fromTypeFilter, statusFilter],
  );
  const { pageItems, Pag } = usePagination(filtered);

  const load = async () => {
    setLoading(true);
    try {
      const [r, di, p, u, dis] = await Promise.all([
        base44.entities.Return.list("-created_date", 200),
        base44.entities.DispatchItem.list("-created_date", 500).catch(() => []),
        base44.entities.Product.list(),
        base44.entities.User.list().catch(() => []),
        base44.entities.Dispatch.list("-created_date", 200),
      ]);
      let visible = r;
      if (role === "sales_agent") {
        visible = r.filter((x) => x.from_user_id === user.id);
      } else if (role === "sales_manager") {
        const myCodes = new Set(
          dis
            .filter((d) => d.manager_id === user.id)
            .map((d) => d.code)
            .filter(Boolean),
        );
        const myAgents = new Set(
          dis
            .filter((d) => d.manager_id === user.id)
            .flatMap((d) => (d.agent_ids || "").split(","))
            .filter(Boolean),
        );
        visible = r.filter(
          (x) => myCodes.has(x.dispatch_code) || myAgents.has(x.from_user_id),
        );
      }
      setRows(visible);
      setAllReturns(r);
      setDispatchItems(di);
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

  const dispatchProductMap = useMemo(() => {
    const map = {};
    for (const di of dispatchItems) {
      (map[di.dispatch_id] = map[di.dispatch_id] || []).push(di);
    }
    return map;
  }, [dispatchItems]);

  const selectedDispatch = useMemo(
    () => dispatches.find((x) => x.id === form.dispatch_id) || null,
    [dispatches, form.dispatch_id],
  );

  const dispatchLines = useMemo(() => {
    if (!selectedDispatch) return [];
    const lines = dispatchProductMap[selectedDispatch.id];
    if (lines && lines.length) return lines;
    if (selectedDispatch.product_id && selectedDispatch.product_name) {
      return [
        {
          product_id: selectedDispatch.product_id,
          product_name: selectedDispatch.product_name,
          quantity: selectedDispatch.quantity || 0,
        },
      ];
    }
    return [];
  }, [selectedDispatch, dispatchProductMap]);

  // max returnable qty per product on the selected dispatch (dispatch qty minus
  // qty already approved or pending on that dispatch).
  const availability = useMemo(() => {
    const map = new Map();
    if (!selectedDispatch) return map;
    for (const line of dispatchLines) {
      const prev = allReturns
        .filter(
          (r) =>
            r.product_id === line.product_id &&
            r.status !== "rejected" &&
            (r.dispatch_id === selectedDispatch.id ||
              r.dispatch_code === selectedDispatch.code),
        )
        .reduce((a, x) => a + (x.quantity || 0), 0);
      map.set(
        line.product_id,
        Math.max(0, (line.quantity || 0) - prev),
      );
    }
    return map;
  }, [selectedDispatch, dispatchLines, allReturns]);

  const setLine = (i, patch) =>
    setForm((f) => ({
      ...f,
      lines: f.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)),
    }));

  const addLine = () =>
    setForm((f) => ({ ...f, lines: [...f.lines, { product_id: "", quantity: 0, reason: "" }] }));

  const removeLine = (i) =>
    setForm((f) => ({
      ...f,
      lines: f.lines.length > 1 ? f.lines.filter((_, j) => j !== i) : blankLines(),
    }));

  const dispatchChoice = (e) => {
    const x = dispatches.find((d) => d.id === e.target.value);
    setForm({
      dispatch_id: e.target.value,
      dispatch_code: x?.code || "",
      lines: blankLines(),
      date: form.date,
    });
  };

  const productOptions = (i) => {
    const used = form.lines
      .map((l, j) => (j === i ? "" : l.product_id))
      .filter(Boolean);
    return dispatchLines.filter(
      (l) =>
        !used.includes(l.product_id) &&
        (availability.get(l.product_id) ?? 0) > 0,
    );
  };

  const save = async () => {
    if (!form.dispatch_id) {
      toast({
        title: "Select a dispatch",
        description: "Returns must be linked to a dispatch.",
        variant: "destructive",
      });
      return;
    }
    const validLines = form.lines.filter(
      (l) => l.product_id && Number(l.quantity) > 0,
    );
    if (!validLines.length) {
      toast({
        title: "Add at least one product",
        description: "Pick a product and enter a quantity to return.",
        variant: "destructive",
      });
      return;
    }
    for (const l of validLines) {
      const max = availability.get(l.product_id) ?? 0;
      if (Number(l.quantity) > max) {
        const name =
          dispatchLines.find((x) => x.product_id === l.product_id)
            ?.product_name || "";
        toast({
          title: `Quantity exceeds available for ${name}`,
          description: `The dispatch has ${max} of ${name} left to return.`,
          variant: "destructive",
        });
        return;
      }
    }
    setSaving(true);
    try {
      const me = user?.full_name || user?.phone || "";
      const autoApproved = canApprove; // admin/owner/store manager approve their own returns
      for (const l of validLines) {
        const product = products.find((p) => p.id === l.product_id);
        await base44.entities.Return.create({
          from_user_id: user.id,
          from_name: me,
          from_type: role,
          to_user_id: "",
          to_name: "",
          to_type: "admin",
          product_id: l.product_id,
          product_name: product?.name || "",
          quantity: Number(l.quantity),
          reason: l.reason || "",
          dispatch_id: form.dispatch_id,
          dispatch_code: form.dispatch_code,
          date: form.date,
          status: autoApproved ? "approved" : "pending",
          approved_by: autoApproved ? me : "",
          approved_date: autoApproved ? today() : "",
          reject_reason: "",
        });
        if (autoApproved && product) {
          await base44.entities.Product.update(product.id, {
            stock_quantity: (product.stock_quantity || 0) + Number(l.quantity || 0),
          });
        }
      }
      if (!autoApproved) {
        await notifyStoreManagers(users, {
          type: "return_recorded",
          title: `Return on ${form.dispatch_code}`,
          message: `Return of ${validLines.length} product(s) recorded on ${form.dispatch_code} — awaiting your approval.`,
          dispatch_id: form.dispatch_id,
          dispatch_code: form.dispatch_code,
        });
      }
      toast({
        title: autoApproved
          ? "Return recorded — approved by you"
          : "Return recorded — pending store manager approval",
      });
      setOpen(false);
      setForm({
        dispatch_id: "",
        dispatch_code: "",
        lines: blankLines(),
        date: today(),
      });
      await load();
    } finally {
      setSaving(false);
    }
  };

  const openReturn = () => {
    setForm((f) => ({
      ...f,
      dispatch_id: lockedDispatch ? f.dispatch_id || "" : "",
      dispatch_code: lockedDispatch ? f.dispatch_code || "" : "",
      lines: blankLines(),
    }));
    setOpen(true);
  };

  const approve = async (r) => {
    setWorking(r.id);
    try {
      const product = products.find((p) => p.id === r.product_id);
      await base44.entities.Return.update(r.id, {
        status: "approved",
        approved_by: user?.full_name || user?.phone || role,
        approved_date: today(),
        reject_reason: "",
      });
      if (product) {
        await base44.entities.Product.update(product.id, {
          stock_quantity: (product.stock_quantity || 0) + Number(r.quantity || 0),
        });
      }
      await notifyUser(r.from_user_id, {
        type: "return_approved",
        title: `Return approved`,
        message: `Your return of ${r.quantity || 0} ${r.product_name || ""} on ${r.dispatch_code} was approved.`,
        user_name: r.from_name || "",
        dispatch_id: r.dispatch_id,
        dispatch_code: r.dispatch_code,
      });
      toast({ title: "Return approved — stock added back" });
      await load();
    } catch {
      toast({ title: "Approval failed", variant: "destructive" });
    } finally {
      setWorking("");
    }
  };

  const openReject = (r) => {
    setRejecting(r);
    setRejectReason("");
  };

  const reject = async () => {
    if (!rejecting) return;
    setWorking(rejecting.id);
    try {
      await base44.entities.Return.update(rejecting.id, {
        status: "rejected",
        approved_by: user?.full_name || user?.phone || role,
        approved_date: today(),
        reject_reason: rejectReason || "Rejected by store manager",
      });
      await notifyUser(rejecting.from_user_id, {
        type: "return_rejected",
        title: `Return rejected`,
        message: `Your return of ${rejecting.quantity || 0} ${rejecting.product_name || ""} on ${rejecting.dispatch_code} was rejected. ${rejectReason ? `Reason: ${rejectReason}` : ""}`,
        user_name: rejecting.from_name || "",
        dispatch_id: rejecting.dispatch_id,
        dispatch_code: rejecting.dispatch_code,
      });
      toast({ title: "Return rejected" });
      setRejecting(null);
      setRejectReason("");
      await load();
    } catch {
      toast({ title: "Rejection failed", variant: "destructive" });
    } finally {
      setWorking("");
    }
  };

  const statusBadge = (r) => {
    if (r.status === "approved")
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">
          <Check className="h-3 w-3" /> Approved
        </span>
      );
    if (r.status === "rejected")
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
          <X className="h-3 w-3" /> Rejected
        </span>
      );
    return (
      <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
        Pending
      </span>
    );
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <div className="flex items-center gap-3">
          <BackButton />
          <h1 className="text-2xl font-semibold tracking-tight">Returns</h1>
        </div>
        <Button onClick={openReturn} className="gap-2">
          <Plus className="h-4 w-4" /> Record Return
        </Button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2 sm:gap-3">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search by from, dispatch, product or reason…"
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
          label="Status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: "pending", label: "Pending" },
            { value: "approved", label: "Approved" },
            { value: "rejected", label: "Rejected" },
          ]}
        />
      </div>

      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>From</TableHead>
              <TableHead>Dispatch</TableHead>
              <TableHead>Qty</TableHead>
              <TableHead>Note</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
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
                  <TableCell className="font-mono text-xs">
                    {r.dispatch_code ||
                      dispatches.find((x) => x.id === r.dispatch_id)?.code ||
                      "—"}
                  </TableCell>
                  <TableCell>{r.quantity}</TableCell>
                  <TableCell className="max-w-[12rem] truncate">{r.reason}</TableCell>
                  <TableCell>{statusBadge(r)}</TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => setViewing(r)}
                        title="Show items"
                        className="rounded p-1.5 hover:bg-accent"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      {canApprove && r.status === "pending" ? (
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            disabled={working === r.id}
                            onClick={() => approve(r)}
                          >
                            <Check className="h-4 w-4" />
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={working === r.id}
                            onClick={() => openReject(r)}
                          >
                            <X className="h-4 w-4" />
                            Reject
                          </Button>
                        </div>
                      ) : canApprove && r.approved_by && r.status !== "pending" ? (
                        <span className="text-xs text-muted-foreground">
                          by {r.approved_by}
                        </span>
                      ) : null}
                    </div>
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
            <DialogTitle>Record Return</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2 max-h-[65vh] overflow-y-auto">
            <div className="grid gap-1.5">
              <Label>Dispatch (required)</Label>
              <select
                className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                value={form.dispatch_id}
                disabled={!!lockedDispatch}
                onChange={dispatchChoice}
              >
                <option value="">
                  {lockedDispatch
                    ? "Dispatch locked for this return"
                    : "Select a dispatch"}
                </option>
                {accessibleDispatches(dispatches, user)
                  .filter(
                    (x) =>
                      !x.is_closed || x.id === (appliedDispatch?.id || ""),
                  )
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.code} — {x.product_name}
                    </option>
                  ))}
              </select>
              {selectedDispatch && (
                <p className="text-xs text-muted-foreground">
                  {dispatchLines.length} product
                  {dispatchLines.length === 1 ? "" : "s"} on this dispatch
                </p>
              )}
            </div>

            {form.dispatch_id ? (
              <div className="grid gap-3">
                <Label>Returned items</Label>
                {form.lines.map((line, i) => (
                  <div
                    key={i}
                    className="grid gap-2 rounded-lg border p-2 sm:grid-cols-2"
                  >
                    <div className="grid gap-1">
                      <Label>Product</Label>
                      <select
                        className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                        value={line.product_id}
                        onChange={(e) => setLine(i, { product_id: e.target.value, quantity: 0 })}
                      >
                        <option value="">Select product</option>
                        {productOptions(i).map((l) => (
                          <option key={l.product_id} value={l.product_id}>
                            {l.product_name || "Product"} (max{" "}
                            {availability.get(l.product_id) ?? 0})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid gap-1">
                      <Label>
                        Quantity
                        {line.product_id
                          ? ` (max ${availability.get(line.product_id) ?? 0})`
                          : ""}
                      </Label>
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          min="0"
                          max={availability.get(line.product_id) ?? 0}
                          value={line.quantity}
                          disabled={!line.product_id}
                          onChange={(e) => {
                            const raw = Number(e.target.value);
                            const max = availability.get(line.product_id) ?? 0;
                            setLine(i, {
                              quantity: max > 0 ? Math.min(raw, max) : raw,
                            });
                          }}
                        />
                        <Button
                          type="button"
                          size="icon"
                          variant="outline"
                          onClick={() => removeLine(i)}
                          aria-label="Remove product"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="grid gap-1 sm:col-span-2">
                      <Label>Note / reason (optional)</Label>
                      <Input
                        value={line.reason}
                        onChange={(e) => setLine(i, { reason: e.target.value })}
                        placeholder="e.g. unsold / damaged / expired"
                      />
                    </div>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-fit gap-2"
                  disabled={productOptions(-1).length === 0}
                  onClick={addLine}
                >
                  <Plus className="h-4 w-4" /> Add product
                </Button>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Select a dispatch to choose which products can be returned.
              </p>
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

      <Dialog open={!!viewing} onOpenChange={() => setViewing(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Return items — {viewing?.dispatch_code || ""}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid grid-cols-2 gap-3 rounded-lg border p-3 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Product</p>
                <p className="font-medium">{viewing?.product_name || "—"}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Quantity</p>
                <p className="font-medium">{viewing?.quantity || 0}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Date</p>
                <p className="font-medium">{viewing?.date || "—"}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">From</p>
                <p className="font-medium">
                  {viewing?.from_name || "—"}{" "}
                  <span className="text-xs text-muted-foreground">
                    ({viewing?.from_type})
                  </span>
                </p>
              </div>
            </div>
            <div className="grid gap-1">
              <p className="text-xs text-muted-foreground">Note</p>
              <p className="text-sm">{viewing?.reason || "—"}</p>
            </div>
            {viewing?.status === "rejected" && viewing?.reject_reason && (
              <div className="grid gap-1">
                <p className="text-xs text-muted-foreground">Reject reason</p>
                <p className="text-sm text-red-600">{viewing.reject_reason}</p>
              </div>
            )}
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Status</span>
              {viewing && statusBadge(viewing)}
              {viewing?.status !== "pending" && viewing?.approved_by && (
                <span className="text-xs text-muted-foreground">
                  by {viewing.approved_by}
                </span>
              )}
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Close</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!rejecting} onOpenChange={() => setRejecting(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              Reject return — {rejecting?.product_name || ""}
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-1.5 py-2">
            <Label>Reason (optional)</Label>
            <Input
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Why is this return rejected?"
            />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button
              variant="destructive"
              onClick={reject}
              disabled={working === (rejecting?.id || "")}
            >
              {working === (rejecting?.id || "") ? "Rejecting…" : "Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}