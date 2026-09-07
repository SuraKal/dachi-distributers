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
import {
  Plus,
  ExternalLink,
  Eye,
  Check,
  X,
} from "lucide-react";
import usePagination, {
  matchesQuery,
} from "@/components/PaginationControls";
import SearchInput from "@/components/SearchInput";
import FilterSelect from "@/components/FilterSelect";
import BackButton from "@/components/BackButton";
import { useAuth } from "@/lib/AuthContext";
import { accessibleDispatches } from "@/lib/dispatchAccess";
import { notifyStoreManagers, notifyUser } from "@/lib/notify";

const today = () => new Date().toISOString().slice(0, 10);
const emptyForm = () => ({
  dispatch_id: "",
  dispatch_code: "",
  sale_id: "",
  evidence_url: "",
  date: today(),
});

export default function GoodsReceipts() {
  const { toast } = useToast();
  const { user } = useAuth();
  const role = user?.role || "admin";
  const canRecord = ["admin", "owner", "store_manager", "sales_manager"].includes(
    role,
  );
  const canApprove = ["admin", "owner", "store_manager"].includes(role);
  const [rows, setRows] = useState([]);
  const [dispatches, setDispatches] = useState([]);
  const [sales, setSales] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [working, setWorking] = useState(""); // receipt id being approved/rejected
  const [rejecting, setRejecting] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [viewReceipt, setViewReceipt] = useState(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const filtered = useMemo(() => {
    return rows.filter((r) =>
      matchesQuery(
        r,
        ["dispatch_code", "sale_code", "date", "recorded_by"],
        query,
        { status: statusFilter },
      ),
    );
  }, [rows, query, statusFilter]);
  const { pageItems, Pag } = usePagination(filtered);

  const load = async () => {
    setLoading(true);
    const [gr, s, d, u] = await Promise.all([
      base44.entities.GoodsReceipt.list("-created_date", 200),
      base44.entities.Sale.list("-created_date", 200),
      base44.entities.Dispatch.list("-created_date", 200),
      base44.entities.User.list().catch(() => []),
    ]);
    let visible = gr;
    if (role === "sales_manager") {
      visible = gr.filter((x) => x.recorded_by_id === user.id);
    } else if (role === "store_manager") {
      // A store manager only sees receipts on dispatches they created.
      const myDispatchCodes = new Set(
        d
          .filter(
            (x) =>
              x.from_user_id === user.id &&
              x.from_type === "store_manager",
          )
          .map((x) => x.code)
          .filter(Boolean),
      );
      const myDispatchIds = new Set(
        d
          .filter(
            (x) =>
              x.from_user_id === user.id &&
              x.from_type === "store_manager",
          )
          .map((x) => x.id)
          .filter(Boolean),
      );
      visible = gr.filter(
        (x) =>
          myDispatchIds.has(x.dispatch_id) ||
          myDispatchCodes.has(x.dispatch_code),
      );
    }
    setRows(visible);
    setSales(s);
    setDispatches(d);
    setUsers(u);
    setLoading(false);
  };
  useEffect(() => {
    load();
  }, []);

  const updateForm = (patch) => setForm((f) => ({ ...f, ...patch }));

  const save = async () => {
    if (!form.evidence_url) {
      toast({ title: "Add evidence (link or file)", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const me = user?.full_name || user?.phone || "";
      const autoApproved = canApprove; // admin/owner/store manager auto-approve
      await base44.entities.GoodsReceipt.create({
        dispatch_id: form.dispatch_id || "",
        dispatch_code: form.dispatch_code || "",
        sale_id: form.sale_id || "",
        sale_code: sales.find((s) => s.id === form.sale_id)?.code || "",
        evidence_url: form.evidence_url,
        date: form.date,
        recorded_by_id: user.id,
        recorded_by: me,
        recorded_by_type: role,
        status: autoApproved ? "approved" : "pending",
        approved_by: autoApproved ? me : "",
        approved_date: autoApproved ? today() : "",
        reject_reason: "",
      });
      if (!autoApproved) {
        await notifyStoreManagers(users, {
          type: "goods_receipt_recorded",
          title: `Goods receipt on ${form.dispatch_code}`,
          message: `A goods receipt on ${form.dispatch_code} was recorded by ${me} — awaiting your approval.`,
          dispatch_id: form.dispatch_id,
          dispatch_code: form.dispatch_code,
        });
      }
      toast({
        title: autoApproved
          ? "Receipt recorded — approved by you"
          : "Receipt recorded — pending approval",
      });
      setOpen(false);
      setForm(emptyForm());
      await load();
    } finally {
      setSaving(false);
    }
  };

  const approve = async (r) => {
    setWorking(r.id);
    try {
      await base44.entities.GoodsReceipt.update(r.id, {
        status: "approved",
        approved_by: user?.full_name || user?.phone || role,
        approved_date: today(),
        reject_reason: "",
      });
      if (r.recorded_by_id) {
        await notifyUser(r.recorded_by_id, {
          type: "goods_receipt_approved",
          title: `Receipt approved`,
          message: `Your goods receipt on ${r.dispatch_code || ""} was approved.`,
          user_name: r.recorded_by || "",
          dispatch_id: r.dispatch_id,
          dispatch_code: r.dispatch_code,
        });
      }
      toast({ title: "Receipt approved" });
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
      await base44.entities.GoodsReceipt.update(rejecting.id, {
        status: "rejected",
        approved_by: user?.full_name || user?.phone || role,
        approved_date: today(),
        reject_reason: rejectReason || "Rejected by store manager",
      });
      if (rejecting.recorded_by_id) {
        await notifyUser(rejecting.recorded_by_id, {
          type: "goods_receipt_rejected",
          title: `Receipt rejected`,
          message: `Your goods receipt on ${rejecting.dispatch_code || ""} was rejected. ${rejectReason ? `Reason: ${rejectReason}` : ""}`,
          user_name: rejecting.recorded_by || "",
          dispatch_id: rejecting.dispatch_id,
          dispatch_code: rejecting.dispatch_code,
        });
      }
      toast({ title: "Receipt rejected" });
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

  const openItems = async (r) => {
    setViewReceipt(r);
  };

  // Dispatches the current user may attach a receipt to. Admins/owners see all;
  // sales managers can record onto dispatches they manage; store managers can
  // record onto dispatches they created.
  const recordableDispatches = useMemo(() => {
    if (["admin", "owner"].includes(role)) return dispatches;
    if (role === "sales_manager") {
      return accessibleDispatches(dispatches, user, { includeClosed: true });
    }
    if (role === "store_manager") {
      return dispatches.filter(
        (x) =>
          x.from_user_id === user.id && x.from_type === "store_manager",
      );
    }
    return [];
  }, [dispatches, role, user]);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <div className="flex items-center gap-3">
          <BackButton />
          <h1 className="text-2xl font-semibold tracking-tight">
            Goods Receipts
          </h1>
        </div>
        {canRecord && (
          <Button onClick={() => setOpen(true)} className="gap-2">
            <Plus className="h-4 w-4" /> Record Receipt
          </Button>
        )}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2 sm:gap-3">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search by dispatch, sale, date…"
          noMargin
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

      <div className="rounded-xl border bg-card overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Dispatch</TableHead>
              <TableHead>Sale</TableHead>
              <TableHead>Recorded By</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Evidence</TableHead>
              <TableHead className="w-10"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                  Loading…
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                  No receipts recorded.
                </TableCell>
              </TableRow>
            ) : filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                  No results for "{query}".
                </TableCell>
              </TableRow>
            ) : (
              pageItems.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{r.date}</TableCell>
                  <TableCell>{r.dispatch_code || "—"}</TableCell>
                  <TableCell>
                    {sales.find((s) => s.id === r.sale_id)?.client_name ||
                      r.sale_code ||
                      "—"}
                  </TableCell>
                  <TableCell>
                    {r.recorded_by || "—"}
                    <span className="text-xs text-muted-foreground">
                      {" "}
                      ({r.recorded_by_type || "—"})
                    </span>
                  </TableCell>
                  <TableCell>{statusBadge(r)}</TableCell>
                  <TableCell>
                    {r.evidence_url ? (
                      <a
                        href={r.evidence_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-primary underline underline-offset-2"
                      >
                        View <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <RowActions
                        items={[
                          {
                            label: "View details",
                            icon: <Eye className="h-4 w-4" />,
                            onClick: () => openItems(r),
                          },
                        ]}
                      />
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
                      ) : canApprove &&
                        r.approved_by &&
                        r.status !== "pending" ? (
                        <span className="text-xs text-muted-foreground whitespace-nowrap">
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
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Record Goods Receipt</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-1.5">
              <Label>Dispatch</Label>
              <select
                className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                value={form.dispatch_id}
                disabled={!!form.dispatch_id}
                onChange={(e) => {
                  const x = dispatches.find(
                    (d) => d.id === e.target.value,
                  );
                  updateForm({
                    dispatch_id: e.target.value,
                    dispatch_code: x?.code || "",
                    sale_id: "",
                  });
                }}
              >
                <option value="">Select dispatch</option>
                {recordableDispatches
                  .filter(
                    (x) =>
                      x.is_closed !== true ||
                      x.id === (form.dispatch_id || ""),
                  )
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.code} — {x.product_name || "—"}
                    </option>
                  ))}
              </select>
            </div>

            <div className="grid gap-1.5">
              <Label>Related Sale</Label>
              <select
                className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                value={form.sale_id}
                onChange={(e) => updateForm({ sale_id: e.target.value })}
              >
                <option value="">Select sale</option>
                {form.dispatch_id
                  ? sales
                      .filter(
                        (s) =>
                          s.dispatch_id === form.dispatch_id ||
                          s.dispatch_code === form.dispatch_code,
                      )
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.date} — {s.client_name} ({s.product_name})
                        </option>
                      ))
                  : []}
              </select>
              {form.dispatch_id &&
                sales.filter(
                  (s) =>
                    s.dispatch_id === form.dispatch_id ||
                    s.dispatch_code === form.dispatch_code,
                ).length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    No sales found on this dispatch yet.
                  </p>
                )}
            </div>

            <ProofInput
              label="Evidence (delivery note / invoice / receipt — link or file)"
              value={form.evidence_url}
              onChange={(url) => updateForm({ evidence_url: url })}
            />

            <div className="grid gap-1.5">
              <Label>Date</Label>
              <Input
                type="date"
                value={form.date}
                onChange={(e) => updateForm({ date: e.target.value })}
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
              Receipt Details — {viewReceipt?.dispatch_code} (
              {viewReceipt?.date})
            </DialogTitle>
          </DialogHeader>
          <div className="rounded-lg border p-3 bg-muted/40">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-xs text-muted-foreground">Dispatch</p>
                <p className="text-sm font-medium">
                  {viewReceipt?.dispatch_code || "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Related Sale</p>
                <p className="text-sm font-medium">
                  {sales.find((s) => s.id === viewReceipt?.sale_id)
                    ?.client_name ||
                    viewReceipt?.sale_code ||
                    "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Recorded By</p>
                <p className="text-sm font-medium">
                  {viewReceipt?.recorded_by || "—"}
                  {viewReceipt?.recorded_by_type
                    ? ` (${viewReceipt.recorded_by_type})`
                    : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <p className="text-xs text-muted-foreground">Status</p>
                {viewReceipt && statusBadge(viewReceipt)}
              </div>
              {viewReceipt?.status !== "pending" &&
                viewReceipt?.approved_by && (
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {viewReceipt.status === "approved"
                        ? "Approved by"
                        : "Rejected by"}
                    </p>
                    <p className="text-sm font-medium">
                      {viewReceipt.approved_by}
                      {viewReceipt.approved_date
                        ? ` — ${viewReceipt.approved_date}`
                        : ""}
                    </p>
                  </div>
                )}
            </div>
            {viewReceipt?.status === "rejected" &&
              viewReceipt?.reject_reason && (
                <div className="mt-3">
                  <p className="text-xs text-muted-foreground">
                    Reject reason
                  </p>
                  <p className="text-sm text-red-600">
                    {viewReceipt.reject_reason}
                  </p>
                </div>
              )}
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
              Reject goods receipt —{" "}
              {rejecting?.dispatch_code || rejecting?.sale_code || ""}
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-1.5 py-2">
            <Label>Reason (optional)</Label>
            <Input
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Why is this receipt rejected?"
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
