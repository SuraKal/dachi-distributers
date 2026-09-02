import React, { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { Link, useSearchParams } from "react-router-dom";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import usePagination, {
  matchesQuery,
} from "@/components/PaginationControls";
import SearchInput from "@/components/SearchInput";
import BackButton from "@/components/BackButton";
import RowActions from "@/components/RowActions";
import { Eye } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogClose,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

// Group movements are now driven by dispatches: whenever a dispatch assigns a
// sales manager and sales agents, that team movement shows up here. This page
// reads dispatch assignments instead of standalone group-transfer records.
export default function GroupTransfers() {
  const { user } = useAuth();
  const role = user?.role || "admin";
  const [searchParams] = useSearchParams();
  const lockedDispatch = searchParams.get("dispatch") || "";
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [viewing, setViewing] = useState(null);
  const filtered = useMemo(
    () =>
      rows.filter((r) =>
        matchesQuery(
          r,
          ["code", "date", "manager_name", "agent_names", "product_name", "status"],
          query,
        ),
      ),
    [rows, query],
  );
  const { pageItems, Pag } = usePagination(filtered);

  const load = async () => {
    setLoading(true);
    try {
      const dis = await base44.entities.Dispatch.list("-created_date", 500);
      let visible = dis.filter((d) => d.manager_id); // team dispatches (have a manager)
      if (lockedDispatch) {
        visible = visible.filter((d) => d.id === lockedDispatch);
      }
      if (role === "sales_manager") {
        visible = visible.filter((d) => d.manager_id === user.id);
      }
      setRows(visible);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const agentChips = (names) =>
    (names || "")
      .split(",")
      .map((n) => n.trim())
      .filter(Boolean)
      .slice(0, 4)
      .map((n) => (
        <span
          key={n}
          className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium"
        >
          {n}
        </span>
      ));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <div className="flex items-center gap-3">
          <BackButton />
          <h1 className="text-2xl font-semibold tracking-tight">
            Group Movements
          </h1>
        </div>
      </div>
      <p className="text-sm text-muted-foreground mb-4">
        Team assignments come from dispatches: when a dispatch assigns a sales
        manager and its sales agents, the movement appears here.
        {lockedDispatch && " Showing the selected dispatch."}
      </p>

      <SearchInput
        value={query}
        onChange={setQuery}
        placeholder="Search by code, manager, agents, status…"
      />

      <div className="rounded-xl border bg-card overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Dispatch</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Manager</TableHead>
              <TableHead>Products</TableHead>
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
                  No group movements yet. Assign a sales manager and its sales
                  agents when creating a dispatch — the team movement will show
                  here.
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
                  <TableCell>
                    <Link
                      to={`/dispatch/${r.id}`}
                      className="font-mono text-xs text-primary hover:underline"
                    >
                      {r.code || r.id}
                    </Link>
                  </TableCell>
                  <TableCell>{r.date}</TableCell>
                  <TableCell className="font-medium">
                    {r.manager_name || "—"}
                  </TableCell>
                  <TableCell className="max-w-[16rem]">
                    <span className="font-medium">{r.quantity}</span>{" "}
                    <span className="text-xs text-muted-foreground">
                      {r.unit}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {r.product_name || `${r.product_count || 0} products`}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                        r.is_closed
                          ? "bg-zinc-200 text-zinc-600"
                          : r.status === "accepted"
                            ? "bg-blue-100 text-blue-800"
                            : r.status === "completed"
                              ? "bg-emerald-100 text-emerald-800"
                              : r.status === "pending"
                                ? "bg-amber-100 text-amber-800"
                                : r.status === "rejected"
                                  ? "bg-red-100 text-red-800"
                                  : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {r.is_closed ? "closed" : r.status}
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

      <Dialog
        open={!!viewing}
        onOpenChange={(v) => !v && setViewing(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Sales Agents</DialogTitle>
          </DialogHeader>
          {viewing && (
            <div className="grid gap-3 py-2 text-sm">
              <div className="grid gap-1.5">
                <span className="font-mono text-xs text-muted-foreground">
                  {viewing.code || viewing.id}
                </span>
                {viewing.manager_name && (
                  <span className="font-medium">
                    {viewing.manager_name}
                  </span>
                )}
                <div className="flex flex-wrap gap-1">
                  {agentChips(viewing.agent_names) || "—"}
                </div>
              </div>
            </div>
          )}
          <div className="flex justify-end">
            <DialogClose asChild>
              <Button variant="outline">Close</Button>
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}