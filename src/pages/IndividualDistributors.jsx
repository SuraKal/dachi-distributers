import React from "react";
import EntityManager from "@/components/EntityManager";

export default function IndividualDistributors() {
  return (
    <EntityManager
      title="Individual Distributor"
      entityName="IndividualDistributor"
      columns={[
        { key: "name", label: "Name" },
        { key: "phone", label: "Phone" },
        { key: "address", label: "Address" },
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
        { key: "address", label: "Address", type: "text" },
        { key: "credit_limit", label: "Credit Limit", type: "number" },
        { key: "balance", label: "Balance", type: "number" },
      ]}
      rowLink={(r) => `/individual-distributors/${r.id}`}
    />
  );
}
