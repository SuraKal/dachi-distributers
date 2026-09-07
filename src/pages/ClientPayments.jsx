import React, { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { Plus, Check, ExternalLink } from "lucide-react";
import usePagination, {
  matchesQuery,
} from "@/components/PaginationControls";
import SearchInput from "@/components/SearchInput";
import FilterSelect from "@/components/FilterSelect";
import BackButton from "@/components/BackButton";
import RowActions from "@/components/RowActions";
import ProofInput from "@/components/ProofInput";
import { useAuth } from "@/lib/AuthContext";
import { accessibleDispatches, recordsForDispatches } from "@/lib/dispatchAccess";
import { useToast } from "@/components/ui/use-toast";

export default function ClientPayments() {
  const { user } = useAuth();
  const { toast } = useToast();
  const role = user?.role || "admin";
  const canApprovePayment = ["admin", "owner"].includes(role);
  const requiresAssignedDispatch = ["sales_manager", "sales_agent"].includes(
    role,
  );
  const [searchParams] = useSearchParams();
  const lockedDispatch = searchParams.get("dispatch") || "";
  const [rows, setRows] = useState([]);
  const [clients, setClients] = useState([]);
  const [dispatches, setDispatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    client_id: "",
    amount: 0,
    method: "cash",
    proof_url: "",
    dispatch_id: "",
    dispatch_code: "",
    date: new Date().toISOString().slice(0, 10),
  });
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [methodFilter, setMethodFilter] = useState("");
  const [clientFilter, setClientFilter] = useState("");
  const [viewing, setViewing] = useState(null);
  const filtered = useMemo(
    () =>
      rows.filter((r) =>
        matchesQuery(r, ["client_name", "method", "status", "date", "dispatch_code"], query, {
          status: statusFilter,
          method: methodFilter,
          client_id: clientFilter,
        }),
      ),
    [rows, query, statusFilter, methodFilter, clientFilter],
  );
  const { pageItems, Pag } = usePagination(filtered);

  const load = async () => {
    setLoading(true);
    const [p, c, dis] = await Promise.all([
      base44.entities.ClientPayment.list("-created_date", 200),
      base44.entities.Client.list(),
      base44.entities.Dispatch.list("-created_date", 200).catch(() => []),
    ]);
    const assignedDispatches = accessibleDispatches(dis, user, {
      includeClosed: true,
    });
    setRows(
      requiresAssignedDispatch
        ? recordsForDispatches(p, assignedDispatches)
        : p,
    );
    setClients(c);
    setDispatches(dis);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const recordableDispatches = useMemo(
    () => accessibleDispatches(dispatches, user),
    [dispatches, user],
  );
  const canRecordPayment =
    !requiresAssignedDispatch || recordableDispatches.length > 0;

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

  const save = async () => {
    if (requiresAssignedDispatch && !form.dispatch_id) {
      toast({
        title: "Select an assigned dispatch",
        description: "Payments must be recorded against one of your open dispatches.",
        variant: "destructive",
      });
      return;
    }
    if (
      requiresAssignedDispatch &&
      !recordableDispatches.some((dispatch) => dispatch.id === form.dispatch_id)
    ) {
      toast({
        title: "Dispatch access required",
        description: "Choose an open dispatch assigned to you.",
        variant: "destructive",
      });
      return;
    }
    setSaving(true);
    try {
      const client = clients.find((c) => c.id === form.client_id);
      const amount = Number(form.amount);
      const status = canApprovePayment ? "confirmed" : "pending";
      const payload = {
        ...form,
        amount,
        client_name: client?.name || "",
        dispatch_id: form.dispatch_id || "",
        dispatch_code: form.dispatch_code || "",
        status,
      };
      await base44.entities.ClientPayment.create(payload);
      if (status === "confirmed" && amount > 0) {
        await base44.entities.Client.update(client.id, {
          balance: Math.max(0, (client.balance || 0) - amount),
        });
      }
      setOpen(false);
      setForm({
        client_id: "",
        amount: 0,
        method: "cash",
        proof_url: "",
        dispatch_id: "",
        dispatch_code: "",
        date: new Date().toISOString().slice(0, 10),
      });
      await load();
    } finally {
      setSaving(false);
    }
  };

  const confirmPayment = async (row) => {
    const client = clients.find((c) => c.id === row.client_id);
    await base44.entities.ClientPayment.update(row.id, { status: "confirmed" });
    if (client) {
      await base44.entities.Client.update(client.id, {
        balance: Math.max(0, (client.balance || 0) - row.amount),
      });
    }
    await load();
  };

  const openView = (row) => setViewing(row);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <div className="flex items-center gap-3">
          <BackButton />
          <h1 className="text-2xl font-semibold tracking-tight">
            Client Payments
          </h1>
        </div>
        <Button
          onClick={() => setOpen(true)}
          className="gap-2"
          disabled={!canRecordPayment}
          title={
            !canRecordPayment
              ? "You need an open assigned dispatch to record a payment."
              : undefined
          }
        >
          <Plus className="h-4 w-4" /> Record Payment
        </Button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2 sm:gap-3">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search by client, method or status…"
          noMargin
        />
        <FilterSelect
          label="Status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: "pending", label: "Pending" },
            { value: "confirmed", label: "Confirmed" },
          ]}
        />
        <FilterSelect
          label="Method"
          value={methodFilter}
          onChange={setMethodFilter}
          options={[
            { value: "cash", label: "Cash" },
            { value: "transfer", label: "Transfer" },
          ]}
        />
        <FilterSelect
          label="Client"
          value={clientFilter}
          onChange={setClientFilter}
          options={clients.map((c) => ({ value: c.id, label: c.name }))}
        />
      </div>

      <div className="rounded-xl border bg-card overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Client</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Method</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Action</TableHead>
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
                  No payments recorded.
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
                  <TableCell>{r.client_name}</TableCell>
                  <TableCell>{(r.amount || 0).toLocaleString()}</TableCell>
                  <TableCell>{r.method}</TableCell>
                  <TableCell>
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${r.status === "confirmed" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}
                    >
                      {r.status}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <RowActions
                      items={[
                        {
                          label: "View details",
                          icon: <ExternalLink className="h-4 w-4" />,
                          onClick: () => openView(r),
                        },
                        ...(r.status === "pending" && canApprovePayment
                          ? [
                              {
                                label: "Confirm proof",
                                icon: <Check className="h-4 w-4" />,
                                onClick: () => confirmPayment(r),
                              },
                            ]
                          : []),
                      ]}
                    />
                    {r.status === "pending" && !canApprovePayment && (
                      <span className="text-xs text-muted-foreground">
                        Awaiting admin approval
                      </span>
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
            <DialogTitle>Record Client Payment</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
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
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label>Amount</Label>
                <Input
                  type="number"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label>Method</Label>
                <select
                  className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                  value={form.method}
                  onChange={(e) => setForm({ ...form, method: e.target.value })}
                >
                  <option value="cash">Cash</option>
                  <option value="transfer">Transfer</option>
                </select>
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
                {!requiresAssignedDispatch && (
                  <option value="">
                    {lockedDispatch
                      ? "Dispatch locked for this payment"
                      : "No dispatch"}
                  </option>
                )}
                {recordableDispatches
                  .filter(
                    (x) =>
                      !x.is_closed || x.id === (appliedDispatch?.id || ""),
                  )
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.code} — {x.manager_name || x.product_name}
                    </option>
                  ))}
              </select>
            </div>
            <ProofInput
              label="Proof (receipt / transfer slip — link or file)"
              value={form.proof_url}
              onChange={(url) => setForm({ ...form, proof_url: url })}
            />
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

      <Dialog open={!!viewing} onOpenChange={(v) => !v && setViewing(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Payment Details</DialogTitle>
          </DialogHeader>
          {viewing && (
            <div className="grid gap-3 py-2">
              <div className="grid gap-1.5">
                <Label>Dispatch</Label>
                <span className="text-sm">
                  {viewing.dispatch_code ||
                    dispatches.find((x) => x.id === viewing.dispatch_id)?.code ||
                    "—"}
                </span>
              </div>
              <div className="grid gap-1.5">
                <Label>Proof</Label>
                {viewing.proof_url ? (
                  <a
                    href={viewing.proof_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm text-blue-600 underline inline-flex items-center gap-1"
                  >
                    View proof <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <span className="text-sm">—</span>
                )}
              </div>
            </div>
          )}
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
