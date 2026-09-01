import React, { useState } from "react";
import EntityManager from "@/components/EntityManager";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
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
import { History, ExternalLink } from "lucide-react";

export default function Clients() {
  const [payOpen, setPayOpen] = useState(false);
  const [payClient, setPayClient] = useState(null);
  const [payments, setPayments] = useState([]);

  const openPayments = async (c) => {
    setPayClient(c);
    const all = await base44.entities.ClientPayment.filter({
      client_id: c.id,
    });
    setPayments(
      all.sort((a, b) => (b.date || "").localeCompare(a.date || "")),
    );
    setPayOpen(true);
  };

  return (
    <div>
      <EntityManager
        title="Client"
        entityName="Client"
        columns={[
          { key: "name", label: "Name" },
          { key: "phone", label: "Phone" },
          { key: "type", label: "Type" },
          {
            key: "credit_limit",
            label: "Credit Limit",
            render: (r) => `${(r.credit_limit || 0).toLocaleString()}`,
          },
          {
            key: "balance",
            label: "Balance",
            render: (r) => `${(r.balance || 0).toLocaleString()}`,
          },
        ]}
        formFields={[
          { key: "name", label: "Name", type: "text" },
          { key: "phone", label: "Phone", type: "text" },
          {
            key: "type",
            label: "Type",
            type: "select",
            options: [
              { value: "individual", label: "Individual" },
              { value: "shop", label: "Shop" },
              { value: "supermarket", label: "Supermarket" },
            ],
          },
          { key: "credit_limit", label: "Credit Limit", type: "number" },
          { key: "balance", label: "Balance", type: "number" },
        ]}
        filters={[
          {
            key: "type",
            label: "Type",
            options: [
              { value: "individual", label: "Individual" },
              { value: "shop", label: "Shop" },
              { value: "supermarket", label: "Supermarket" },
            ],
          },
        ]}
        rowLink={(r) => `/clients/${r.id}`}
        rowActions={[
          {
            key: "payments",
            icon: <History className="h-4 w-4" />,
            title: "Payment history",
            onClick: openPayments,
          },
        ]}
        extraDialogs={() => (
          <Dialog open={payOpen} onOpenChange={setPayOpen}>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>
                  Payment History — {payClient?.name}
                </DialogTitle>
              </DialogHeader>
              <div className="max-h-[60vh] overflow-y-auto overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Proof</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payments.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={5}
                          className="text-center text-muted-foreground py-6"
                        >
                          No payments recorded yet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      payments.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell>{p.date}</TableCell>
                          <TableCell className="text-red-600">
                            -{p.amount.toLocaleString()}
                          </TableCell>
                          <TableCell>{p.method}</TableCell>
                          <TableCell>
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${p.status === "confirmed" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}
                            >
                              {p.status}
                            </span>
                          </TableCell>
                          <TableCell>
                            {p.proof_url ? (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                asChild
                              >
                                <a
                                  href={p.proof_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  title="View proof"
                                >
                                  <ExternalLink className="h-4 w-4" />
                                </a>
                              </Button>
                            ) : (
                              "—"
                            )}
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
        )}
      />
    </div>
  );
}