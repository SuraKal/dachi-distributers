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
import { Plus, CheckCheck, Eye } from "lucide-react";
import usePagination, {
  matchesQuery,
} from "@/components/PaginationControls";
import SearchInput from "@/components/SearchInput";
import FilterSelect from "@/components/FilterSelect";
import BackButton from "@/components/BackButton";
import RowActions from "@/components/RowActions";

export default function Disputes() {
  const [searchParams] = useSearchParams();
  const lockedDispatch = searchParams.get("dispatch") || "";
  const [rows, setRows] = useState([]);
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    sale_id: "",
    reason: "",
    dispatch_id: "",
    dispatch_code: "",
    date: new Date().toISOString().slice(0, 10),
  });
  const [resolving, setResolving] = useState(null);
  const [resolution, setResolution] = useState("");
  const [viewing, setViewing] = useState(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dispatches, setDispatches] = useState([]);
  const filtered = useMemo(
    () =>
      rows.filter((r) =>
        matchesQuery(r, ["code", "client_name", "distributor_name"], query, {
          status: statusFilter,
        }),
      ),
    [rows, query, statusFilter],
  );
  const { pageItems, Pag } = usePagination(filtered);

  // Sales listed for the dispute are limited to the selected dispatch so the
  // related-sale dropdown always matches the dispatch context.
  const dispatchSales = useMemo(
    () =>
      form.dispatch_id
        ? sales.filter(
            (s) =>
              s.dispatch_id === form.dispatch_id ||
              (form.dispatch_code && s.dispatch_code === form.dispatch_code),
          )
        : sales,
    [sales, form.dispatch_id, form.dispatch_code],
  );
  const genCode = (p) =>
    `${p}-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.random().toString(36).toUpperCase().slice(2, 6)}`;

  const load = async () => {
    setLoading(true);
    const [d, s, dis] = await Promise.all([
      base44.entities.Dispute.list("-created_date", 200),
      base44.entities.Sale.list("-created_date", 200),
      base44.entities.Dispatch.list("-created_date", 200),
    ]);
    setRows(d);
    setSales(s);
    setDispatches(dis);
    setLoading(false);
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

  const save = async () => {
    setSaving(true);
    try {
      const sale = sales.find((s) => s.id === form.sale_id);
      const payload = {
        ...form,
        code: genCode("DSP"),
        dispatch_id: form.dispatch_id || "",
        client_id: sale?.client_id || "",
        client_name: sale?.client_name || "",
      };
      await base44.entities.Dispute.create(payload);
      if (sale) {
        await base44.entities.Sale.update(sale.id, {
          confirmation_status: "disputed",
        });
      }
      setOpen(false);
      setForm({
        sale_id: "",
        reason: "",
        dispatch_id: "",
        dispatch_code: "",
        date: new Date().toISOString().slice(0, 10),
      });
      await load();
    } finally {
      setSaving(false);
    }
  };

  const resolve = async () => {
    await base44.entities.Dispute.update(resolving.id, {
      status: "resolved",
      resolution,
    });
    setResolving(null);
    setResolution("");
    await load();
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <div className="flex items-center gap-3">
          <BackButton />
          <h1 className="text-2xl font-semibold tracking-tight">Disputes</h1>
        </div>
        <Button onClick={() => setOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" /> Open Dispute
        </Button>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2 sm:gap-3">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Filter by code or party…"
          noMargin
        />
        <FilterSelect
          label="Status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: "open", label: "Open" },
            { value: "resolved", label: "Resolved" },
          ]}
        />
      </div>

      <div className="rounded-xl border bg-card overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Party</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="text-center text-muted-foreground py-8"
                >
                  Loading…
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="text-center text-muted-foreground py-8"
                >
                  No disputes.
                </TableCell>
              </TableRow>
            ) : filtered.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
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
                      {r.client_name || r.distributor_name || "—"}
                    </TableCell>
                    <TableCell>
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${r.status === "open" ? "bg-red-100 text-red-800" : "bg-emerald-100 text-emerald-800"}`}
                      >
                        {r.status}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <RowActions
                        items={[
                          {
                            label: "View details",
                            icon: <Eye className="h-4 w-4" />,
                            onClick: () => setViewing(r),
                          },
                          ...(r.status === "open"
                            ? [
                                {
                                  label: "Resolve",
                                  icon: <CheckCheck className="h-4 w-4" />,
                                  onClick: () => setResolving(r),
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
            <DialogTitle>Open Dispute</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-1.5">
              <Label>Dispatch {lockedDispatch ? "" : "(optional)"}</Label>
              <select
                className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                value={form.dispatch_id}
                disabled={!!lockedDispatch}
                onChange={(e) => {
                  const x = dispatches.find(
                    (d) => d.id === e.target.value,
                  );
                  setForm({
                    ...form,
                    sale_id: "",
                    dispatch_id: e.target.value,
                    dispatch_code: x?.code || "",
                  });
                }}
              >
                <option value="">
                  {lockedDispatch
                    ? "Dispatch locked for this dispute"
                    : "No dispatch"}
                </option>
                {dispatches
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
            </div>
            <div className="grid gap-1.5">
              <Label>Related Sale</Label>
              <select
                className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                value={form.sale_id}
                onChange={(e) => setForm({ ...form, sale_id: e.target.value })}
              >
                <option value="">Select sale</option>
                {dispatchSales.length === 0 && (
                  <option value="" disabled>
                    No sales on this dispatch yet
                  </option>
                )}
                {dispatchSales.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.date} — {s.client_name} ({s.product_name})
                  </option>
                ))}
              </select>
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

      <Dialog open={!!resolving} onOpenChange={(v) => !v && setResolving(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Resolve Dispute</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-1.5">
              <Label>Resolution</Label>
              <Input
                value={resolution}
                onChange={(e) => setResolution(e.target.value)}
                placeholder="Admin decision / correction"
              />
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button onClick={resolve}>Resolve</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!viewing} onOpenChange={(v) => !v && setViewing(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Dispute Details</DialogTitle>
          </DialogHeader>
          {viewing && (
            <div className="grid gap-3 py-2 text-sm">
              <div className="grid gap-1.5">
                <Label className="text-muted-foreground">Dispatch</Label>
                <span className="font-mono text-xs">
                  {viewing.dispatch_code ||
                    dispatches.find((x) => x.id === viewing.dispatch_id)
                      ?.code ||
                    "—"}
                </span>
              </div>
              <div className="grid gap-1.5">
                <Label className="text-muted-foreground">Reason</Label>
                <span>{viewing.reason || "—"}</span>
              </div>
              <div className="grid gap-1.5">
                <Label className="text-muted-foreground">Resolution</Label>
                <span>{viewing.resolution || "—"}</span>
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
