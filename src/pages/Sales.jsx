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
import ProofInput from "@/components/ProofInput";
import { Plus, Check, AlertTriangle, Trash2, Eye } from "lucide-react";
import usePagination, {
  matchesQuery,
} from "@/components/PaginationControls";
import SearchInput from "@/components/SearchInput";
import FilterSelect from "@/components/FilterSelect";
import BackButton from "@/components/BackButton";
import RowActions from "@/components/RowActions";
import { accessibleDispatches, recordsForDispatches } from "@/lib/dispatchAccess";

const statusColor = {
  pending: "bg-amber-100 text-amber-800",
  confirmed: "bg-emerald-100 text-emerald-800",
  disputed: "bg-red-100 text-red-800",
};
const today = () => new Date().toISOString().slice(0, 10);
const genCode = (p) =>
  `${p}-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.random().toString(36).toUpperCase().slice(2, 6)}`;
const CLIENT_CODE = "12345";

export default function Sales() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const lockedDispatch = searchParams.get("dispatch") || "";
  const role = user?.role || "admin";
  const myName = user?.full_name || user?.phone;
  const isAgent = role === "sales_agent";
  const isManager = role === "sales_manager";
  const canRecord = ["admin", "owner", "sales_manager", "sales_agent"].includes(role);
  const canConfirm = ["admin", "owner", "store_manager"].includes(role);
  const canRecordForDistributor = ["admin", "owner"].includes(role);
  const seesAllDispatches = ["admin", "owner"].includes(role);
  const blankForm = () => ({
    seller_type: isAgent ? "agent" : "",
    seller_name: isAgent ? myName : "",
    client_id: "",
    dispatch_id: "",
    dispatch_code: "",
    date: today(),
    cash_amount: 0,
    credit_amount: 0,
    transfer_amount: 0,
    transfer_proof_url: "",
    items: [],
  });
  const { toast } = useToast();
  const [rows, setRows] = useState([]);
  const [clients, setClients] = useState([]);
  const [products, setProducts] = useState([]);
  const [distributors, setDistributors] = useState([]);
  const [agents, setAgents] = useState([]);
  const [dispatches, setDispatches] = useState([]);
  const [dispatchItems, setDispatchItems] = useState([]);
  const [saleItems, setSaleItems] = useState([]);
  const [returnItems, setReturnItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState(null);
  const [otp, setOtp] = useState("");
  const [verified, setVerified] = useState(false);
  const [viewSale, setViewSale] = useState(null);
  const [viewItems, setViewItems] = useState([]);
  const [form, setForm] = useState(blankForm);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [transferFilter, setTransferFilter] = useState("");
  const [sellerFilter, setSellerFilter] = useState("");
  const filtered = useMemo(
    () =>
      rows.filter((r) =>
        matchesQuery(
          r,
          [
            "code",
            "client_name",
            "product_name",
            "confirmation_status",
            "transfer_status",
            "seller_name",
            "date",
          ],
          query,
          {
            confirmation_status: statusFilter,
            transfer_status: transferFilter,
            seller_type: sellerFilter,
          },
        ),
      ),
    [rows, query, statusFilter, transferFilter, sellerFilter],
  );
  const { pageItems, Pag } = usePagination(filtered);

  const load = async () => {
    setLoading(true);
    const [s, c, p, d, dis, us, di, si, ri] = await Promise.all([
      base44.entities.Sale.list("-created_date", 200),
      base44.entities.Client.list(),
      base44.entities.Product.list(),
      base44.entities.IndividualDistributor.list(),
      base44.entities.Dispatch.list("-created_date", 200),
      base44.entities.User.list(),
      base44.entities.DispatchItem.list("-created_date", 500).catch(() => []),
      base44.entities.SaleItem.list("-created_date", 500).catch(() => []),
      base44.entities.Return.list("-created_date", 500).catch(() => []),
    ]);
    const usesAssignedDispatches = isAgent || isManager;
    const assignedDispatches = accessibleDispatches(dis, user, {
      includeClosed: true,
    });
    setRows(
      usesAssignedDispatches
        ? recordsForDispatches(s, assignedDispatches)
        : s,
    );
    setClients(c);
    setProducts(p);
    setDistributors(d);
    setAgents(us.filter((u) => u.role === "sales_agent"));
    setDispatchItems(di);
    setSaleItems(si);
    setReturnItems(ri);
    setDispatches(
      isAgent
        ? assignedDispatches
        : isManager
          ? assignedDispatches
          : role === "store_manager"
            ? dis.filter((x) => x.from_user_id === user.id)
            : dis,
    );
    setLoading(false);
  };
  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!lockedDispatch || form.dispatch_id) return;
    const d = dispatches.find((x) => x.id === lockedDispatch);
    if (d) {
      setForm((f) => ({
        ...f,
        dispatch_id: d.id,
        dispatch_code: d.code,
      }));
    }
  }, [dispatches, lockedDispatch, form.dispatch_id]);

  const canSeeDispatch = (x) =>
    seesAllDispatches ||
    (role === "store_manager" && x.from_user_id === user.id) ||
    (isManager && x.manager_id === user.id) ||
    (isAgent && (x.agent_ids || "").split(",").includes(user.id));

  const usableDispatches = useMemo(
    () => dispatches.filter((x) => !x.is_closed && x.product_name && canSeeDispatch(x)),
    [dispatches, role, user],
  );
  const requiresAssignedDispatch = isAgent || isManager;
  const canRecordAssignedSale =
    !requiresAssignedDispatch || usableDispatches.length > 0;

  const dispatchProductMap = useMemo(() => {
    const map = {};
    for (const di of dispatchItems) {
      map[di.dispatch_id] = map[di.dispatch_id] || [];
      map[di.dispatch_id].push(di);
    }
    return map;
  }, [dispatchItems]);

  const dispatchAgents = useMemo(() => {
    if (!form.dispatch_id) return agents;
    const d = dispatches.find((x) => x.id === form.dispatch_id);
    const ids = (d?.agent_ids || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const list = ids.length
      ? agents.filter((a) => ids.includes(a.id))
      : [];
    return list.length ? list : agents;
  }, [form.dispatch_id, dispatches, agents]);

  const selectedAvailability = useMemo(() => {
    const did = form.dispatch_id;
    if (!did) return new Map();
    const d = dispatches.find((x) => x.id === did);
    if (!d) return new Map();
    const lines =
      dispatchProductMap[did] ||
      (d.product_id && d.product_name
        ? [
            {
              product_id: d.product_id,
              product_name: d.product_name,
              quantity: d.quantity || 0,
            },
          ]
        : []);
    const saleById = new Map(rows.map((s) => [s.id, s]));
    const map = new Map();
    for (const line of lines) {
      const sold = saleItems
        .filter((si) => {
          const sale = saleById.get(si.sale_id);
          return (
            sale &&
            (sale.dispatch_id === did || sale.dispatch_code === d.code) &&
            si.product_id === line.product_id
          );
        })
        .reduce((a, x) => a + (x.quantity || 0), 0);
      const returned = returnItems
        .filter(
          (r) =>
            (r.dispatch_id === did || r.dispatch_code === d.code) &&
            r.product_id === line.product_id &&
            r.status === "approved",
        )
        .reduce((a, x) => a + (x.quantity || 0), 0);
      map.set(line.product_id, {
        dispatched: line.quantity || 0,
        sold,
        returned,
        remaining: Math.max(0, (line.quantity || 0) - sold - returned),
        product_name: line.product_name,
      });
    }
    return map;
  }, [form.dispatch_id, dispatches, dispatchProductMap, rows, saleItems, returnItems]);

  const productOptions = useMemo(() => {
    if (form.dispatch_id) {
      const out = [];
      for (const [pid, info] of selectedAvailability) {
        if (info.remaining > 0)
          out.push({ id: pid, label: `${info.product_name} — left ${info.remaining}` });
      }
      return out;
    }
    return products.map((p) => ({
      id: p.id,
      label: `${p.name} (stock ${p.stock_quantity || 0})`,
    }));
  }, [form.dispatch_id, selectedAvailability, products]);

  const availForProduct = (pid) => {
    if (!form.dispatch_id) {
      const p = products.find((x) => x.id === pid);
      return p ? p.stock_quantity || 0 : 0;
    }
    const info = selectedAvailability.get(pid);
    return info ? info.remaining : 0;
  };

  const addItem = () =>
    setForm((f) => ({
      ...f,
      items: [...f.items, { product_id: "", quantity: 1, unit_price: 0 }],
    }));
  const updateItem = (i, patch) =>
    setForm((f) => ({
      ...f,
      items: f.items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)),
    }));
  const removeItem = (i) =>
    setForm((f) => ({ ...f, items: f.items.filter((_, idx) => idx !== i) }));
  const onProductPick = (i, pid) => {
    const p = products.find((x) => x.id === pid);
    updateItem(i, { product_id: pid, unit_price: p?.selling_price || 0 });
  };

  const resetSale = () => {
    setStep(1);
    setDraft(null);
    setOtp("");
    setVerified(false);
  };
  const openSale = () => {
    setOpen(true);
  };
  const discardSale = () => {
    resetSale();
    setForm(blankForm());
    setOpen(false);
  };

  const isDistributorSale = form.seller_type === "individual_distributor";

  const computeDraft = () => {
    if (
      ["store_manager", "sales_manager", "sales_agent"].includes(role) &&
      !form.dispatch_id
    ) {
      toast({
        title: "Select one of your assigned dispatches first",
        description: "Dispatch, products and seller are all derived from the dispatch you choose.",
        variant: "destructive",
      });
      return null;
    }
    if (!isDistributorSale && !form.client_id) {
      toast({ title: "Select a client", variant: "destructive" });
      return null;
    }
    if (!form.items.length) {
      toast({ title: "Add at least one product", variant: "destructive" });
      return null;
    }
    if (form.items.some((it) => !it.product_id)) {
      toast({ title: "Every line needs a product", variant: "destructive" });
      return null;
    }
    const over = form.items.find((it) => {
      const max = form.dispatch_id
        ? (selectedAvailability.get(it.product_id) || {}).remaining || 0
        : (products.find((p) => p.id === it.product_id) || {}).stock_quantity ||
          0;
      return Number(it.quantity) > max;
    });
    if (over) {
      const overName = form.dispatch_id
        ? selectedAvailability.get(over.product_id)?.product_name
        : products.find((p) => p.id === over.product_id)?.name;
      const maxQty = form.dispatch_id
        ? (selectedAvailability.get(over.product_id) || {}).remaining || 0
        : (products.find((p) => p.id === over.product_id) || {}).stock_quantity ||
          0;
      toast({
        title: "Quantity exceeds available stock",
        description: `${overName || "Product"}: selling ${over.quantity} but only ${maxQty} left.`,
        variant: "destructive",
      });
      return null;
    }
    if (Number(form.transfer_amount) > 0 && !form.transfer_proof_url) {
      toast({ title: "Transfer requires proof", variant: "destructive" });
      return null;
    }
    const client = clients.find((c) => c.id === form.client_id);
    const credit = Number(form.credit_amount);
    const newBalance = (client?.balance || 0) + credit;
    const overLimit =
      client && credit > 0 && newBalance > (client.credit_limit || 0);
    const totalQty = form.items.reduce(
      (s, it) => s + Number(it.quantity || 0),
      0,
    );
    const totalAmount = form.items.reduce(
      (s, it) => s + Number(it.quantity || 0) * Number(it.unit_price || 0),
      0,
    );
    const names = form.items
      .map((it) => products.find((p) => p.id === it.product_id)?.name)
      .filter(Boolean);
    return { client, credit, newBalance, overLimit, totalQty, totalAmount, names };
  };

  const requestApproval = () => {
    const d = computeDraft();
    if (!d) return;
    if (isDistributorSale) {
      persistSale(d);
      return;
    }
    setDraft(d);
    setOtp("");
    setVerified(false);
    setStep(2);
    toast({
      title: `Verification code sent to ${d.client?.phone || d.client?.name}`,
      description: "Ask the client for the code and enter it.",
    });
  };

  const verifyCode = () => {
    if (String(otp || "").trim() !== CLIENT_CODE) {
      toast({
        title: "Incorrect code",
        description: "Ask the client for the code and try again.",
        variant: "destructive",
      });
      return;
    }
    setVerified(true);
    toast({ title: "Code verified — sale detail unlocked" });
  };

  const persistSale = async (d) => {
    setSaving(true);
    try {
      const sale = await base44.entities.Sale.create({
        code: genCode("SAL"),
        dispatch_id: form.dispatch_id || "",
        dispatch_code: form.dispatch_code || "",
        seller_type: form.seller_type,
        seller_name: isAgent ? myName : form.seller_name,
        client_id: isDistributorSale ? "" : form.client_id,
        client_name: isDistributorSale
          ? form.seller_name
          : d.client?.name || "",
        date: form.date,
        cash_amount: Number(form.cash_amount),
        credit_amount: d.credit,
        transfer_amount: Number(form.transfer_amount),
        transfer_proof_url: form.transfer_proof_url,
        total_amount: d.totalAmount,
        product_name:
          d.names.length > 1 ? `${d.names.length} items` : d.names[0] || "",
        quantity: d.totalQty,
        unit_price: 0,
        confirmation_status: "confirmed",
        client_approved: isDistributorSale ? false : true,
        client_approved_by: isDistributorSale ? "" : myName,
        client_approved_date: isDistributorSale ? "" : today(),
        transfer_status: Number(form.transfer_amount) > 0 ? "pending" : "none",
      });

      for (const it of form.items) {
        const p = products.find((x) => x.id === it.product_id);
        await base44.entities.SaleItem.create({
          sale_id: sale.id,
          product_id: it.product_id,
          product_name: p?.name || "",
          quantity: Number(it.quantity),
          unit_price: Number(it.unit_price),
          line_total: Number(it.quantity) * Number(it.unit_price),
        });
        await base44.entities.Product.update(p.id, {
          stock_quantity: Math.max(
            0,
            (p.stock_quantity || 0) - Number(it.quantity),
          ),
        });
      }
      if (d.credit > 0 && !isDistributorSale) {
        await base44.entities.Client.update(d.client.id, {
          balance: d.newBalance,
        });
      }
      if (isDistributorSale) {
        toast({ title: "Distributor sale recorded" });
      } else if (d.overLimit) {
        toast({
          title: "Warning",
          description: `Sale approved & recorded — client credit limit exceeded. Balance now ${d.newBalance.toLocaleString()}.`,
          variant: "destructive",
        });
      } else {
        toast({ title: "Sale approved by client & recorded" });
      }
      setOpen(false);
      resetSale();
      setForm(blankForm());
      await load();
    } finally {
      setSaving(false);
    }
  };

  const approveSale = () => {
    if (draft) persistSale(draft);
  };

  const disapproveSale = () => {
    toast({
      title: "Sale disapproved by client",
      description: "The sale was not recorded.",
      variant: "destructive",
    });
    setOpen(false);
    resetSale();
  };

  const confirmSale = async (sale) => {
    await base44.entities.Sale.update(sale.id, {
      confirmation_status: "confirmed",
    });
    await load();
  };
  const confirmTransfer = async (sale) => {
    await base44.entities.Sale.update(sale.id, {
      transfer_status: "confirmed",
    });
    await load();
  };
  const openItems = async (sale) => {
    const its = await base44.entities.SaleItem.filter({ sale_id: sale.id });
    setViewItems(its);
    setViewSale(sale);
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <div className="flex items-center gap-3">
          <BackButton />
          <h1 className="text-2xl font-semibold tracking-tight">Sales</h1>
        </div>
        {canRecord && (
          <Button
            onClick={openSale}
            className="gap-2"
            disabled={!canRecordAssignedSale}
            title={
              !canRecordAssignedSale
                ? "You need an open assigned dispatch to record a sale."
                : undefined
            }
          >
            <Plus className="h-4 w-4" /> Record Sale
          </Button>
        )}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2 sm:gap-3">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search by code, client, item, seller, status…"
          noMargin
        />
        <FilterSelect
          label="Confirmation"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: "pending", label: "Pending" },
            { value: "confirmed", label: "Confirmed" },
            { value: "disputed", label: "Disputed" },
          ]}
        />
        <FilterSelect
          label="Transfer"
          value={transferFilter}
          onChange={setTransferFilter}
          options={[
            { value: "none", label: "None" },
            { value: "pending", label: "Pending" },
            { value: "confirmed", label: "Confirmed" },
          ]}
        />
        <FilterSelect
          label="Seller"
          value={sellerFilter}
          onChange={setSellerFilter}
          options={[
            { value: "agent", label: "Agent" },
            { value: "individual_distributor", label: "Distributor" },
          ]}
        />
      </div>

      <div className="rounded-xl border bg-card overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Client</TableHead>
              <TableHead>Total</TableHead>
              <TableHead>Confirmation</TableHead>
              <TableHead className="text-right">Actions</TableHead>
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
                  No sales recorded.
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
                  <TableCell className="font-mono text-xs">
                    {r.code || "—"}
                  </TableCell>
                  <TableCell>{r.date}</TableCell>
                  <TableCell className="font-medium">{r.client_name}</TableCell>
                  <TableCell>
                    {(r.total_amount || 0).toLocaleString()}
                  </TableCell>
                  <TableCell>
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${statusColor[r.confirmation_status] || ""}`}
                    >
                      {r.confirmation_status}
                    </span>
                    {r.client_approved && (
                      <span className="ml-1 text-xs text-emerald-600">
                        · client approved
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <RowActions
                      items={[
                        {
                          label: "View details",
                          icon: <Eye className="h-4 w-4" />,
                          onClick: () => openItems(r),
                        },
                        ...(r.confirmation_status === "pending" && canConfirm
                          ? [
                              { divider: true },
                              {
                                label: "Confirm sale",
                                icon: <Check className="h-4 w-4" />,
                                onClick: () => confirmSale(r),
                              },
                            ]
                          : []),
                        ...(r.transfer_status === "pending" && canConfirm
                          ? [
                              { divider: true },
                              {
                                label: "Approve transfer proof",
                                icon: <AlertTriangle className="h-4 w-4" />,
                                onClick: () => confirmTransfer(r),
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

      {/* Record sale */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {step === 2 ? "Client Approval" : isDistributorSale ? "Record Distributor Sale" : "Record Sale"}
            </DialogTitle>
          </DialogHeader>
          {step === 1 && (
          <div className="grid gap-4 py-2 max-h-[65vh] overflow-y-auto">
            <div className="grid gap-1.5">
              <Label>Dispatch {requiresAssignedDispatch ? "(required)" : ""}</Label>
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
                    dispatch_id: e.target.value,
                    dispatch_code: x?.code || "",
                    seller_name:
                      form.seller_type === "agent" ? "" : form.seller_name,
                    items: [],
                  });
                }}
              >
                <option value="">
                  {lockedDispatch
                    ? "Dispatch locked for this sale"
                    : "Select dispatch"}
                </option>
                {usableDispatches.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.code} — {x.product_name}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">
                {lockedDispatch
                  ? "Dispatch locked — this sale is recorded inside the selected dispatch."
                  : "Only dispatches you're assigned to (still open) are listed. Products are locked to the chosen dispatch."}
              </p>
            </div>

            {!isAgent && (
              <>
                <div className="grid gap-1.5">
                  <Label>Seller (optional)</Label>
                  <select
                    className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                    value={form.seller_type}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        seller_type: e.target.value,
                        seller_name: "",
                      })
                    }
                  >
                    <option value="">None — unassigned</option>
                    <option value="agent">Sales Agent</option>
                    {canRecordForDistributor && (
                      <option value="individual_distributor">
                        Individual Distributor
                      </option>
                    )}
                  </select>
                  {!canRecordForDistributor && (
                    <p className="text-xs text-muted-foreground">
                      Individual distributors record their own sales — you can
                      only record on behalf of yourself or a sales agent.
                    </p>
                  )}
                </div>
                {form.seller_type === "agent" && (
                  <div className="grid gap-1.5">
                    <Label>Sales Agent</Label>
                    <select
                      className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                      value={form.seller_name}
                      onChange={(e) =>
                        setForm({ ...form, seller_name: e.target.value })
                      }
                    >
                      <option value="">{form.dispatch_id ? "Select agent from this dispatch" : "Select agent"}</option>
                      {dispatchAgents.map((a) => (
                        <option key={a.id} value={a.full_name || a.phone}>
                          {a.full_name || a.phone}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {form.seller_type === "individual_distributor" && (
                  <div className="grid gap-1.5">
                    <Label>Individual Distributor</Label>
                    <select
                      className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                      value={form.seller_name}
                      onChange={(e) =>
                        setForm({ ...form, seller_name: e.target.value })
                      }
                    >
                      <option value="">Select distributor</option>
                      {distributors.map((d) => (
                        <option key={d.id} value={d.name}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </>
            )}

            <div className="grid gap-1.5">
              <Label>Client</Label>
              <select
                className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                value={form.client_id}
                onChange={(e) =>
                  setForm({ ...form, client_id: e.target.value })
                }
                disabled={isDistributorSale}
              >
                <option value="">
                  {isDistributorSale
                    ? "The distributor sells directly — no client"
                    : "Select client"}
                </option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.type})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <Label>Products</Label>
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
                        onChange={(e) => onProductPick(i, e.target.value)}
                      >
                        <option value="">Select</option>
                        {productOptions.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-4 md:col-span-2 grid gap-1">
                      <Label className="text-xs">Qty</Label>
                      <Input
                        type="number"
                        value={it.quantity}
                        onChange={(e) => {
                          const q = Math.max(1, Number(e.target.value) || 0);
                          const max = it.product_id
                            ? availForProduct(it.product_id)
                            : 0;
                          updateItem(i, {
                            quantity:
                              it.product_id && max > 0 && q > max ? max : q,
                          });
                        }}
                      />
                    </div>
                    <div className="col-span-4 md:col-span-3 grid gap-1">
                      <Label className="text-xs">Unit Price</Label>
                      <Input
                        type="number"
                        value={it.unit_price}
                        onChange={(e) =>
                          updateItem(i, { unit_price: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-span-4 md:col-span-1">
                      <button
                        onClick={() => removeItem(i)}
                        className="rounded p-2 hover:bg-accent text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    {form.dispatch_id && it.product_id && (
                      <div className="col-span-12">
                        <p
                          className={
                            Number(it.quantity) > availForProduct(it.product_id)
                              ? "text-xs text-red-600"
                              : "text-xs text-muted-foreground"
                          }
                        >
                          {availForProduct(it.product_id) <= 0
                            ? "No stock left on this dispatch"
                            : `Available on this dispatch: ${availForProduct(it.product_id)} units`}
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border p-3 bg-muted/40">
              <p className="text-sm font-medium mb-3">
                Payment Split (total for this sale)
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="grid gap-1.5">
                  <Label className="text-xs">Cash</Label>
                  <Input
                    type="number"
                    value={form.cash_amount}
                    onChange={(e) =>
                      setForm({ ...form, cash_amount: Number(e.target.value) })
                    }
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label className="text-xs">Credit</Label>
                  <Input
                    type="number"
                    value={form.credit_amount}
                    onChange={(e) =>
                      setForm({ ...form, credit_amount: Number(e.target.value) })
                    }
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label className="text-xs">Transfer</Label>
                  <Input
                    type="number"
                    value={form.transfer_amount}
                    onChange={(e) =>
                      setForm({ ...form, transfer_amount: Number(e.target.value) })
                    }
                  />
                </div>
              </div>
              {Number(form.transfer_amount) > 0 && (
                <div className="mt-3">
                  <ProofInput
                    label="Transfer Proof (link or file)"
                    value={form.transfer_proof_url}
                    onChange={(url) =>
                      setForm({ ...form, transfer_proof_url: url })
                    }
                  />
                </div>
              )}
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
          )}
          {step === 2 && draft && (
            <div className="grid gap-4 py-2">
              <div className="rounded-lg border bg-muted/40 p-4">
                <p className="text-sm font-semibold">
                  Verification code sent to {draft.client?.phone || draft.client?.name}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Ask the client for the code, then enter it to see the full sale
                  detail before approving.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Input
                    value={otp}
                    disabled={verified}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder={`Code (demo: ${CLIENT_CODE})`}
                    className="max-w-[200px]"
                    inputMode="numeric"
                  />
                  {!verified ? (
                    <Button variant="outline" onClick={verifyCode}>
                      Verify
                    </Button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                      <Check className="h-3 w-3" /> Code verified
                    </span>
                  )}
                </div>
              </div>

              {verified && (
                <div className="rounded-lg border p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-1">
                    <p className="text-sm font-medium">
                      Sale detail — {draft.client?.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {form.date}
                      {form.dispatch_code ? ` · ${form.dispatch_code}` : ""}
                    </p>
                  </div>
                  <div className="rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Product</TableHead>
                          <TableHead>Qty</TableHead>
                          <TableHead>Price</TableHead>
                          <TableHead>Total</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {form.items.map((it, i) => {
                          const p = products.find(
                            (x) => x.id === it.product_id,
                          );
                          return (
                            <TableRow key={i}>
                              <TableCell className="font-medium">
                                {p?.name || "—"}
                              </TableCell>
                              <TableCell>{it.quantity}</TableCell>
                              <TableCell>
                                {Number(it.unit_price || 0).toLocaleString()}
                              </TableCell>
                              <TableCell>
                                {(
                                  Number(it.quantity || 0) *
                                  Number(it.unit_price || 0)
                                ).toLocaleString()}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground">Total</p>
                      <p className="font-semibold">
                        {(draft.totalAmount || 0).toLocaleString()}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Cash</p>
                      <p>{(form.cash_amount || 0).toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Credit</p>
                      <p>{(draft.credit || 0).toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Transfer</p>
                      <p>{(form.transfer_amount || 0).toLocaleString()}</p>
                    </div>
                  </div>
                  {draft.overLimit && (
                    <p className="mt-2 text-xs text-red-600">
                      Client credit limit will be exceeded (balance after:{" "}
                      {draft.newBalance.toLocaleString()}). The client
                      approving will still record the sale.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            {step === 2 && draft ? (
              <Button variant="ghost" onClick={discardSale}>
                Discard
              </Button>
            ) : null}
            {step === 1 ? (
              <>
                <DialogClose asChild>
                  <Button variant="outline">Close</Button>
                </DialogClose>
                <Button onClick={requestApproval}>
                  {isDistributorSale
                    ? "Record Distributor Sale"
                    : "Request Client Approval"}
                </Button>
              </>
            ) : !verified ? (
              <Button
                variant="outline"
                onClick={() => {
                  setStep(1);
                  setDraft(null);
                }}
              >
                Back
              </Button>
            ) : (
              <>
                <Button
                  variant="destructive"
                  onClick={disapproveSale}
                  disabled={saving}
                >
                  Disapprove
                </Button>
                <Button onClick={approveSale} disabled={saving}>
                  {saving ? "Recording…" : "Approve & Record"}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View details */}
      <Dialog open={!!viewSale} onOpenChange={(v) => !v && setViewSale(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              Sale Details — {viewSale?.client_name} ({viewSale?.date})
            </DialogTitle>
          </DialogHeader>
          <div className="overflow-x-auto">
            <div className="mb-4 grid grid-cols-2 gap-3 rounded-lg border bg-muted/40 p-4 text-sm sm:grid-cols-3">
              <div>
                <p className="text-xs text-muted-foreground">Dispatch</p>
                <p className="font-medium">
                  {viewSale?.dispatch_code ||
                    dispatches.find((x) => x.id === viewSale?.dispatch_id)
                      ?.code ||
                    "—"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Seller</p>
                <p className="font-medium">
                  {viewSale?.seller_name ||
                    (viewSale?.seller_type === "individual_distributor"
                      ? "Distributor"
                      : "—")}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Total</p>
                <p className="font-semibold">
                  {(viewSale?.total_amount || 0).toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Cash</p>
                <p className="font-medium">
                  {(viewSale?.cash_amount || 0).toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Credit</p>
                <p className="font-medium">
                  {(viewSale?.credit_amount || 0).toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Transfer</p>
                <p className="font-medium">
                  {(viewSale?.transfer_amount || 0).toLocaleString()}
                </p>
              </div>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Qty</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead>Total</TableHead>
                </TableRow>
              </TableHeader>
            <TableBody>
              {viewItems.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="text-center text-muted-foreground py-4"
                  >
                    No items.
                  </TableCell>
                </TableRow>
              ) : (
                viewItems.map((it) => (
                  <TableRow key={it.id}>
                    <TableCell className="font-medium">
                      {it.product_name}
                    </TableCell>
                    <TableCell>{it.quantity}</TableCell>
                    <TableCell>
                      {(it.unit_price || 0).toLocaleString()}
                    </TableCell>
                    <TableCell>
                      {(
                        it.line_total ||
                        it.quantity * it.unit_price ||
                        0
                      ).toLocaleString()}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
            </Table>
          </div>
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
