import React from "react";
import EntityManager from "@/components/EntityManager";

export default function Suppliers() {
  return (
    <EntityManager
      title="Supplier"
      entityName="Supplier"
      columns={[
        { key: "name", label: "Name" },
        { key: "phone", label: "Phone" },
        {
          key: "premium",
          label: "Premium",
          render: (r) => (r.premium ? "Yes" : "No"),
        },
        {
          key: "payable_balance",
          label: "Payable Balance",
          render: (r) => `${(r.payable_balance || 0).toLocaleString()}`,
        },
      ]}
      formFields={[
        { key: "name", label: "Name", type: "text" },
        { key: "phone", label: "Phone", type: "text" },
        { key: "premium", label: "Premium Flag", type: "boolean" },
        { key: "payable_balance", label: "Payable Balance", type: "number" },
      ]}
      filters={[
        {
          key: "premium",
          label: "Premium",
          options: [
            { value: "true", label: "Yes" },
            { value: "false", label: "No" },
          ],
        },
      ]}
    />
  );
}
