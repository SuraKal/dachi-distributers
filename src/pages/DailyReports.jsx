import React, { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { ClipboardList, Check, X, Forward } from "lucide-react";
import usePagination, {
  matchesQuery,
} from "@/components/PaginationControls";
import SearchInput from "@/components/SearchInput";
import FilterSelect from "@/components/FilterSelect";
import BackButton from "@/components/BackButton";
import RowActions from "@/components/RowActions";

const statusVariant = {
  submitted: "secondary",
  approved: "default",
  rejected: "destructive",
  forwarded: "default",
};

const today = () => new Date().toISOString().slice(0, 10);

export default function DailyReports() {
  const { user } = useAuth();
  const role = user?.role || "admin";
  const { toast } = useToast();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    report_date: today(),
    summary: "",
    dispatch_id: "",
    dispatch_code: "",
  });
  const [dispatches, setDispatches] = useState([]);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const filtered = useMemo(
    () =>
      reports.filter((r) =>
        matchesQuery(
          r,
          ["agent_name", "report_date", "status", "summary", "manager_name"],
          query,
          { status: statusFilter },
        ),
      ),
    [reports, query, statusFilter],
  );
  const { pageItems, Pag } = usePagination(filtered);

  const load = async () => {
    try {
      const [all, dis] = await Promise.all([
        base44.entities.DailyReport.list("-report_date", 200),
        base44.entities.Dispatch.list("-created_date", 200).catch(() => []),
      ]);
      let visible = all;
      if (role === "sales_agent") {
        const me = user?.full_name || user?.phone;
        visible = all.filter(
          (r) => r.agent_id === user?.id || r.agent_name === me,
        );
      } else if (role === "sales_manager") {
        // Scope to the manager's own teams: reports linked to dispatches they
        // manage, or unattached reports from agents on their dispatches.
        const myDispatches = dis.filter((d) => d.manager_id === user?.id);
        const myCodes = new Set(
          myDispatches.map((d) => d.code).filter(Boolean),
        );
        const myAgents = new Set(
          myDispatches.flatMap((d) =>
            (d.agent_ids || "").split(",").filter(Boolean),
          ),
        );
        visible = all.filter(
          (r) =>
            (r.dispatch_code && myCodes.has(r.dispatch_code)) ||
            (!r.dispatch_code && myAgents.has(r.agent_id)),
        );
      }
      setReports(visible);
      setDispatches(dis);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const submitReport = async () => {
    setSaving(true);
    try {
      const agentName = user?.full_name || user?.phone;
      const sales = await base44.entities.Sale.filter(
        { seller_name: agentName },
        "-created_date",
        500,
      );
      // Totals reconcile with the dispatch ledger: when a dispatch is
      // selected, only count that day's sales linked to the same dispatch.
      const daySales = sales.filter((s) => s.date === form.report_date);
      const linkedSales = form.dispatch_code
        ? daySales.filter((s) => s.dispatch_code === form.dispatch_code)
        : daySales;
      const total_cash = linkedSales.reduce(
        (s, x) => s + (x.cash_amount || 0),
        0,
      );
      const total_credit = linkedSales.reduce(
        (s, x) => s + (x.credit_amount || 0),
        0,
      );
      const total_transfer = linkedSales.reduce(
        (s, x) => s + (x.transfer_amount || 0),
        0,
      );
      await base44.entities.DailyReport.create({
        agent_id: user?.id,
        agent_name: agentName,
        report_date: form.report_date,
        summary: form.summary,
        sales_count: linkedSales.length,
        total_cash,
        total_credit,
        total_transfer,
        dispatch_id: form.dispatch_id || "",
        dispatch_code: form.dispatch_code || "",
        status: "submitted",
      });
      toast({ title: "Daily report submitted" });
      setOpen(false);
      setForm({ report_date: today(), summary: "", dispatch_id: "", dispatch_code: "" });
      load();
    } catch (e) {
      toast({
        title: "Failed",
        description: String(e?.message || e),
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const approve = async (r) => {
    await base44.entities.DailyReport.update(r.id, {
      status: "approved",
      manager_name: user?.full_name || user?.phone,
      approved_date: today(),
    });
    toast({ title: "Report approved" });
    load();
  };

  const reject = async (r) => {
    const notes = window.prompt("Reason for rejection:", r.manager_notes || "");
    if (notes === null) return;
    await base44.entities.DailyReport.update(r.id, {
      status: "rejected",
      manager_notes: notes,
      manager_name: user?.full_name || user?.phone,
    });
    load();
  };

  const forwardAll = async () => {
    const approved = reports.filter((r) => r.status === "approved");
    if (!approved.length) {
      toast({ title: "No approved reports to forward" });
      return;
    }
    await base44.entities.DailyReport.bulkUpdate(
      approved.map((r) => ({ id: r.id, status: "forwarded" })),
    );
    toast({ title: `${approved.length} report(s) forwarded to Admin` });
    load();
  };

  const isAgent = role === "sales_agent";
  const isManager = role === "sales_manager";
  const mgrSignature = (r) => (r.manager_name ? `by ${r.manager_name}` : "");

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <div className="flex items-center gap-3">
          <BackButton />
          <h1 className="text-2xl font-semibold tracking-tight">Daily Reports</h1>
        </div>
        <div className="flex gap-2">
          {isManager && (
            <Button variant="outline" onClick={forwardAll}>
              <Forward className="h-4 w-4" /> Forward approved to Admin
            </Button>
          )}
          {isAgent && (
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogTrigger asChild>
                <Button>
                  <ClipboardList className="h-4 w-4" /> Submit Report
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Submit daily report</DialogTitle>
                </DialogHeader>
                <div className="space-y-3">
                  <div>
                    <Label>Date</Label>
                    <input
                      type="date"
                      className="mt-1 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm"
                      value={form.report_date}
                      onChange={(e) =>
                        setForm({ ...form, report_date: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <Label>Dispatch (optional)</Label>
                    <select
                      className="mt-1 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm"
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
                        .filter(
                          (x) =>
                            !x.is_closed &&
                            x.type === "in_house" &&
                            (x.agent_ids || "")
                              .split(",")
                              .includes(user.id),
                        )
                        .map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.code} — {x.manager_name}
                          </option>
                        ))}
                    </select>
                    {dispatches.every(
                      (x) =>
                        x.is_closed ||
                        x.type !== "in_house" ||
                        !(x.agent_ids || "").split(",").includes(user.id),
                    ) && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        No open in-house dispatch assigned to you yet.
                      </p>
                    )}
                  </div>
                  <div>
                    <Label>Summary of the day's work</Label>
                    <Textarea
                      className="mt-1"
                      rows={5}
                      value={form.summary}
                      onChange={(e) =>
                        setForm({ ...form, summary: e.target.value })
                      }
                      placeholder="Routes visited, notable issues, etc."
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Cash, credit and transfer totals are auto-calculated from
                    sales recorded on this date — and limited to the selected
                    dispatch when one is linked.
                  </p>
                </div>
                <DialogFooter>
                  <Button
                    onClick={submitReport}
                    disabled={saving || !form.report_date}
                  >
                    {saving ? "Submitting…" : "Submit"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2 sm:gap-3">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search by agent, date or status…"
          noMargin
        />
        <FilterSelect
          label="Status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: "submitted", label: "Submitted" },
            { value: "approved", label: "Approved" },
            { value: "rejected", label: "Rejected" },
            { value: "forwarded", label: "Forwarded" },
          ]}
        />
      </div>

      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Agent</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="hidden md:table-cell">Dispatch</TableHead>
              <TableHead className="hidden sm:table-cell">Sales</TableHead>
              <TableHead className="hidden sm:table-cell">Cash</TableHead>
              <TableHead className="hidden sm:table-cell">Credit</TableHead>
              <TableHead className="hidden sm:table-cell">Transfer</TableHead>
              <TableHead>Status</TableHead>
              {isManager && <TableHead className="w-32">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && (
              <TableRow>
                <TableCell colSpan={9}>Loading…</TableCell>
              </TableRow>
            )}
            {!loading && reports.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} className="text-muted-foreground">
                  No reports yet.
                </TableCell>
              </TableRow>
            )}
            {!loading && reports.length > 0 && filtered.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={9}
                  className="text-center text-muted-foreground py-8"
                >
                  No results for "{query}".
                </TableCell>
              </TableRow>
            )}
            {pageItems.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="font-medium">{r.agent_name}</TableCell>
                <TableCell>{r.report_date}</TableCell>
                <TableCell className="hidden font-mono text-xs md:table-cell">
                  {r.dispatch_code || "—"}
                </TableCell>
                <TableCell className="hidden sm:table-cell">
                  {r.sales_count || 0}
                </TableCell>
                <TableCell className="hidden sm:table-cell">
                  {(r.total_cash || 0).toLocaleString()}
                </TableCell>
                <TableCell className="hidden sm:table-cell">
                  {(r.total_credit || 0).toLocaleString()}
                </TableCell>
                <TableCell className="hidden sm:table-cell">
                  {(r.total_transfer || 0).toLocaleString()}
                </TableCell>
                <TableCell>
                  <Badge variant={statusVariant[r.status] || "secondary"}>
                    {r.status}
                  </Badge>
                  {r.manager_notes && (
                    <span className="block text-xs text-muted-foreground mt-1">
                      {r.manager_notes} {mgrSignature(r)}
                    </span>
                  )}
                </TableCell>
                {isManager && (
                  <TableCell>
                    {r.status === "submitted" && (
                      <RowActions
                        items={[
                          {
                            label: "Approve",
                            icon: <Check className="h-4 w-4" />,
                            onClick: () => approve(r),
                          },
                          {
                            label: "Reject",
                            icon: <X className="h-4 w-4" />,
                            destructive: true,
                            onClick: () => reject(r),
                          },
                        ]}
                      />
                    )}
                    {r.status === "approved" && (
                      <span className="text-xs text-muted-foreground">
                        Ready to forward
                      </span>
                    )}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Pag />
    </div>
  );
}
