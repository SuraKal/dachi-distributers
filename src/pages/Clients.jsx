import React from "react";
import EntityManager from "@/components/EntityManager";

export default function Clients() {
  return (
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
    />
  );
}
