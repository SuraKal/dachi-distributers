import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";

// Counts of items awaiting attention per nav page.
// Badges mirror the visibility + action rules used on each page, so a badge
// only appears for the current role when that role actually sees/owns the item.
export function useNavBadges(user, refreshKey) {
  const role = user?.role || "admin";
  const [badges, setBadges] = useState({});

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [
          dispatches,
          returns,
          payments,
          clients,
          sales,
          reports,
          disputes,
        ] = await Promise.all([
          base44.entities.Dispatch.list("-created_date", 500).catch(
            () => [],
          ),
          base44.entities.Return.list("-created_date", 300).catch(() => []),
          base44.entities.ClientPayment.filter({ status: "pending" }).catch(
            () => [],
          ),
          base44.entities.Client.filter({ status: "unapproved" }).catch(
            () => [],
          ),
          base44.entities.Sale.list("-created_date", 500).catch(() => []),
          base44.entities.DailyReport.list("-report_date", 300).catch(
            () => [],
          ),
          base44.entities.Dispute.list("-created_date", 200).catch(() => []),
        ]);

        // Dispatch: pending dispatches the current role can accept.
        const dispatchCount = dispatches.filter((d) => {
          if (d.status !== "pending") return false;
          if (role === "sales_agent")
            return (d.agent_ids || "").split(",").includes(user.id);
          if (role === "sales_manager") return d.manager_id === user.id;
          return true;
        }).length;

        // Returns: pending returns visible on the Returns page for this role.
        let pendingReturns = returns.filter((r) => r.status === "pending");
        if (role === "sales_agent") {
          pendingReturns = pendingReturns.filter(
            (x) => x.from_user_id === user.id,
          );
        } else if (role === "sales_manager") {
          const myDis = dispatches.filter((d) => d.manager_id === user.id);
          const myCodes = new Set(
            myDis.map((d) => d.code).filter(Boolean),
          );
          const myAgents = new Set(
            myDis
              .flatMap((d) => (d.agent_ids || "").split(","))
              .filter(Boolean),
          );
          pendingReturns = pendingReturns.filter(
            (x) =>
              myCodes.has(x.dispatch_code) || myAgents.has(x.from_user_id),
          );
        }

        // Client Payments: pending payments awaiting confirmation.
        const paymentCount = payments.length;

        // Clients: unapproved clients awaiting approval (admin/owner).
        const clientCount = ["admin", "owner"].includes(role)
          ? clients.length
          : 0;

        // Sales: transfer proofs awaiting confirmation.
        const saleCount = sales.filter(
          (s) => s.transfer_status === "pending",
        ).length;

        // Daily Reports: submitted reports awaiting the sales manager's
        // approval, scoped to their dispatches/agents like the page.
        let pendingReports = reports.filter((r) => r.status === "submitted");
        if (role === "sales_manager") {
          const myDis = dispatches.filter((d) => d.manager_id === user.id);
          const myCodes = new Set(
            myDis.map((d) => d.code).filter(Boolean),
          );
          const myAgents = new Set(
            myDis
              .flatMap((d) => (d.agent_ids || "").split(","))
              .filter(Boolean),
          );
          pendingReports = pendingReports.filter(
            (r) =>
              (r.dispatch_code && myCodes.has(r.dispatch_code)) ||
              (!r.dispatch_code && myAgents.has(r.agent_id)),
          );
        } else {
          pendingReports = [];
        }

        // Disputes: open disputes awaiting resolution (admin/owner).
        const disputeCount =
          ["admin", "owner"].includes(role)
            ? disputes.filter((d) => d.status === "open").length
            : 0;

        const next = {};
        if (dispatchCount > 0) next["/dispatch"] = dispatchCount;
        if (pendingReturns.length > 0) next["/returns"] = pendingReturns.length;
        if (paymentCount > 0) next["/client-payments"] = paymentCount;
        if (clientCount > 0) next["/clients"] = clientCount;
        if (saleCount > 0) next["/sales"] = saleCount;
        if (pendingReports.length > 0)
          next["/daily-reports"] = pendingReports.length;
        if (disputeCount > 0) next["/disputes"] = disputeCount;

        if (!cancelled) setBadges(next);
      } catch {
        // Leave badges empty on failure; pages still work standalone.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.role, refreshKey]);

  return badges;
}