// Local seed data for the Distributor app. Replaces the data that used to be
// seeded into the Base44 backend and mirrors the shapes that the pages expect.

export const SEED_USERS = [
  {
    id: "u-admin-1",
    phone: "+256700000001",
    full_name: "Amina Admin",
    role: "admin",
    email: "admin@distributor.app",
  },
  {
    id: "u-owner-1",
    phone: "+256700000002",
    full_name: "Omar Owner",
    role: "owner",
    email: "owner@distributor.app",
  },
  {
    id: "u-mgr-1",
    phone: "+256700000003",
    full_name: "Maria Manager",
    role: "sales_manager",
    email: "manager@distributor.app",
  },
  {
    id: "u-agent-1",
    phone: "+256700000004",
    full_name: "Alice Agent",
    role: "sales_agent",
    email: "agent1@distributor.app",
  },
  {
    id: "u-agent-2",
    phone: "+256700000005",
    full_name: "Bob Agent",
    role: "sales_agent",
    email: "agent2@distributor.app",
  },
  {
    id: "u-agent-3",
    phone: "+256700000006",
    full_name: "Carol Agent",
    role: "sales_agent",
    email: "agent3@distributor.app",
  },
];

// Demo login passwords (local-only mock), keyed by phone number.
export const SEED_CREDENTIALS = {
  "+256700000001": "password123",
  "+256700000002": "password123",
  "+256700000003": "password123",
  "+256700000004": "password123",
  "+256700000005": "password123",
  "+256700000006": "password123",
};

const D = (offset) => {
  const d = new Date(2026, 7, 30);
  d.setDate(d.getDate() - offset);
  return d.toISOString().slice(0, 10);
};

export function buildSeedData() {
  const users = SEED_USERS.map((u) => ({ ...u }));
  const byRole = (r) => users.filter((u) => u.role === r);
  const admins = byRole("admin").concat(byRole("owner"));
  const managers = byRole("sales_manager");
  const agents = byRole("sales_agent");
  const pickUser = (arr, i) => arr[i % Math.max(1, arr.length)] || null;
  const uname = (u) => (u && (u.full_name || u.phone)) || "—";

  const suppliers = [
    { name: "Fresh Farms Co.", phone: "+256700111222", premium: true, payable_balance: 120000 },
    { name: "Global Grains Ltd", phone: "+256700333444", premium: false, payable_balance: 85000 },
    { name: "Pure Oil Industries", phone: "+256700555666", premium: true, payable_balance: 200000 },
    { name: "Daily Dairy Suppliers", phone: "+256700777888", premium: false, payable_balance: 45000 },
  ];

  const img = {
    rice: "https://media.base44.com/images/public/6a914d3f9779f9760f9354d5/59798e00a_generated_image.png",
    oil: "https://media.base44.com/images/public/6a914d3f9779f9760f9354d5/a8143692a_generated_image.png",
    sugar: "https://media.base44.com/images/public/6a914d3f9779f9760f9354d5/62c6780e0_generated_image.png",
    flour: "https://media.base44.com/images/public/6a914d3f9779f9760f9354d5/e326747a5_generated_image.png",
    water: "https://media.base44.com/images/public/6a914d3f9779f9760f9354d5/a52bd0c20_generated_image.png",
    soap: "https://media.base44.com/images/public/6a914d3f9779f9760f9354d5/91f0870f0_generated_image.png",
  };

  const products = [
    { id: "p-1", name: "Long Grain Rice", sku: "RICE-5KG", unit_type: "kilo", unit_size: 5, selling_price: 12000, acquisition_cost: 9000, stock_quantity: 480, image_url: img.rice },
    { id: "p-2", name: "Cooking Oil", sku: "OIL-2L", unit_type: "liter", unit_size: 2, selling_price: 8000, acquisition_cost: 6000, stock_quantity: 290, image_url: img.oil },
    { id: "p-3", name: "Granulated Sugar", sku: "SUG-1KG", unit_type: "kilo", unit_size: 1, selling_price: 5000, acquisition_cost: 3500, stock_quantity: 760, image_url: img.sugar },
    { id: "p-4", name: "Wheat Flour", sku: "FLR-2KG", unit_type: "kilo", unit_size: 2, selling_price: 6000, acquisition_cost: 4200, stock_quantity: 540, image_url: img.flour },
    { id: "p-5", name: "Packaged Water", sku: "WTR-12PK", unit_type: "carton", unit_size: 12, selling_price: 15000, acquisition_cost: 10000, stock_quantity: 190, image_url: img.water },
    { id: "p-6", name: "Detergent Soap", sku: "SOAP-6PK", unit_type: "pack", unit_size: 6, selling_price: 9000, acquisition_cost: 6500, stock_quantity: 380, image_url: img.soap },
  ];
  const P = (i) => products[i];

  const clients = [
    { id: "c-1", name: "Kampala Mini Mart", phone: "+256772100001", type: "shop", credit_limit: 500000, balance: 180000, registered_by_id: pickUser(agents, 0).id },
    { id: "c-2", name: "Sarah's Supermarket", phone: "+256772100002", type: "supermarket", credit_limit: 1000000, balance: 420000, registered_by_id: pickUser(agents, 0).id },
    { id: "c-3", name: "John Mukasa", phone: "+256772100003", type: "individual", credit_limit: 100000, balance: 35000, registered_by_id: pickUser(agents, 1).id },
    { id: "c-4", name: "Nakawa Trading Store", phone: "+256772100004", type: "shop", credit_limit: 300000, balance: 95000, registered_by_id: pickUser(agents, 1).id },
    { id: "c-5", name: "Grace Atim", phone: "+256772100005", type: "individual", credit_limit: 80000, balance: 12000, registered_by_id: pickUser(agents, 2).id },
  ];
  const C = (i) => clients[i];

  const distributors = [
    { id: "d-1", name: "Peter Okello", phone: "+256772200001", address: "Gulu Town", credit_limit: 200000, balance: 60000 },
    { id: "d-2", name: "Mary Akot", phone: "+256772200002", address: "Lira City", credit_limit: 150000, balance: 25000 },
    { id: "d-3", name: "David Opio", phone: "+256772200003", address: "Gulu Market", credit_limit: 180000, balance: 40000 },
  ];

  const unitOf = (p) =>
    `${p.unit_size && p.unit_size !== 1 ? p.unit_size + " " : ""}${p.unit_type || "piece"}`;
  const grpAgents = agents.slice(0, 2);
  const grpAgentIds = grpAgents.map((a) => a.id).join(",");
  const grpAgentNames = grpAgents.map(uname).join(", ");

  const dispatches = [
    { id: "dch-1", code: "DCH-0001", from_user_id: pickUser(admins, 0).id, from_name: uname(pickUser(admins, 0)), from_type: "admin", to_user_id: pickUser(agents, 0).id, to_name: uname(pickUser(agents, 0)), to_type: "sales_agent", is_group: false, product_id: P(0).id, product_name: P(0).name, unit: unitOf(P(0)), quantity: 80, payment_method: "cash", cash_amount: 960000, credit_amount: 0, status: "accepted", note: "Rice for northern route", date: D(16) },
    { id: "dch-2", code: "DCH-0002", from_user_id: pickUser(admins, 0).id, from_name: uname(pickUser(admins, 0)), from_type: "admin", to_user_id: pickUser(managers, 0).id, to_name: uname(pickUser(managers, 0)), to_type: "sales_manager", is_group: false, product_id: P(1).id, product_name: P(1).name, unit: unitOf(P(1)), quantity: 60, payment_method: "credit", cash_amount: 0, credit_amount: 480000, status: "accepted", note: "Oil on credit to manager", date: D(14) },
    { id: "dch-3", code: "DCH-0003", from_user_id: pickUser(admins, 0).id, from_name: uname(pickUser(admins, 0)), from_type: "admin", to_user_id: "", to_name: "Group", to_type: "sales_agent", is_group: true, agent_ids: grpAgentIds, agent_names: grpAgentNames, product_id: P(4).id, product_name: P(4).name, unit: unitOf(P(4)), quantity: 100, payment_method: "transfer", cash_amount: 0, credit_amount: 0, transfer_reference: "TXN-DCH-3301", proof_url: img.water, status: "pending", note: "Group water campaign", date: D(10) },
    { id: "dch-4", code: "DCH-0004", from_user_id: pickUser(managers, 0).id, from_name: uname(pickUser(managers, 0)), from_type: "sales_manager", to_user_id: pickUser(agents, 1).id, to_name: uname(pickUser(agents, 1)), to_type: "sales_agent", is_group: false, product_id: P(2).id, product_name: P(2).name, unit: unitOf(P(2)), quantity: 40, payment_method: "split", cash_amount: 100000, credit_amount: 100000, status: "completed", note: "Sugar dispatch", date: D(8) },
  ];
  const DCH = (i) => dispatches[i];

  const salesData = [
    { code: "SAL-0001", seller: pickUser(agents, 0), client: C(0), items: [{ p: P(0), qty: 10, price: 12000 }], cash: 60000, credit: 60000, transfer: 0, conf: "confirmed", tStatus: "none", date: D(12) },
    { code: "SAL-0002", seller: pickUser(agents, 1), client: C(1), items: [{ p: P(1), qty: 8, price: 8000 }, { p: P(2), qty: 5, price: 5000 }], cash: 0, credit: 0, transfer: 89000, conf: "confirmed", tStatus: "confirmed", tProof: img.oil, date: D(10) },
    { code: "SAL-0003", seller: pickUser(agents, 1), client: C(3), items: [{ p: P(2), qty: 20, price: 5000 }], cash: 50000, credit: 50000, transfer: 0, conf: "pending", tStatus: "none", date: D(7) },
    { code: "SAL-0004", seller: pickUser(agents, 0), client: C(2), items: [{ p: P(3), qty: 4, price: 6000 }], cash: 0, credit: 24000, transfer: 0, conf: "confirmed", tStatus: "none", date: D(6) },
    { code: "SAL-0005", seller: pickUser(agents, 2), client: C(4), items: [{ p: P(5), qty: 6, price: 9000 }], cash: 0, credit: 0, transfer: 54000, conf: "pending", tStatus: "pending", tProof: img.soap, date: D(2) },
    { code: "SAL-0006", seller: pickUser(agents, 0), client: C(1), items: [{ p: P(0), qty: 12, price: 12000 }, { p: P(4), qty: 3, price: 15000 }], cash: 100000, credit: 51000, transfer: 0, conf: "confirmed", tStatus: "none", date: D(1) },
    { code: "SAL-0007", seller: pickUser(agents, 1), client: C(0), items: [{ p: P(1), qty: 10, price: 8000 }], cash: 0, credit: 0, transfer: 80000, conf: "confirmed", tStatus: "confirmed", tProof: img.oil, date: D(0) },
    { code: "SAL-0008", seller: pickUser(agents, 2), client: C(3), items: [{ p: P(3), qty: 8, price: 6000 }, { p: P(5), qty: 2, price: 9000 }], cash: 30000, credit: 36000, transfer: 0, conf: "pending", tStatus: "none", date: D(0) },
  ];

  const sales = salesData.map((s, i) => {
    const total = s.items.reduce((a, it) => a + it.qty * it.price, 0);
    const summary = s.items.map((it) => `${it.p.name} x${it.qty}`).join(", ");
    return {
      id: `sale-${i + 1}`,
      code: s.code,
      dispatch_id: [DCH(0).id, DCH(1).id, DCH(3).id, "", "", "", DCH(1).id, ""][i] || "",
      seller_id: s.seller.id,
      seller_name: uname(s.seller),
      seller_type: "agent",
      client_id: s.client.id,
      client_name: s.client.name,
      product_id: s.items[0].p.id,
      product_name: summary,
      quantity: s.items.reduce((a, it) => a + it.qty, 0),
      unit_price: s.items[0].price,
      cash_amount: s.cash,
      credit_amount: s.credit,
      transfer_amount: s.transfer,
      transfer_proof_url: s.tProof || "",
      total_amount: total,
      confirmation_status: s.conf,
      transfer_status: s.tStatus,
      date: s.date,
    };
  });

  const saleItems = [];
  salesData.forEach((s, i) => {
    s.items.forEach((it) => {
      saleItems.push({
        id: `saleitem-${saleItems.length + 1}`,
        sale_id: sales[i].id,
        product_id: it.p.id,
        product_name: it.p.name,
        quantity: it.qty,
        unit_price: it.price,
        line_total: it.qty * it.price,
      });
    });
  });

  return {
    User: users,
    Supplier: suppliers.map((s, i) => ({ id: `sup-${i + 1}`, ...s })),
    Product: products,
    Client: clients,
    IndividualDistributor: distributors,
    GoodsReceipt: [
      { id: "gr-1", supplier_id: "sup-1", supplier_name: suppliers[0].name, product_id: P(0).id, product_name: P(0).name, quantity: 200, unit_cost: 9000, cash_amount: 1200000, credit_amount: 600000, transfer_amount: 0, evidence_url: img.rice, date: D(20) },
      { id: "gr-2", supplier_id: "sup-3", supplier_name: suppliers[2].name, product_id: P(1).id, product_name: P(1).name, quantity: 150, unit_cost: 6000, cash_amount: 0, credit_amount: 0, transfer_amount: 900000, transfer_reference: "TXN-GR-8821", evidence_url: img.oil, date: D(18) },
      { id: "gr-3", supplier_id: "sup-2", supplier_name: suppliers[1].name, product_id: P(2).id, product_name: P(2).name, quantity: 300, unit_cost: 3500, cash_amount: 700000, credit_amount: 350000, transfer_amount: 0, evidence_url: img.sugar, date: D(15) },
      { id: "gr-4", supplier_id: "sup-4", supplier_name: suppliers[3].name, product_id: P(4).id, product_name: P(4).name, quantity: 120, unit_cost: 10000, cash_amount: 0, credit_amount: 0, transfer_amount: 1200000, transfer_reference: "TXN-GR-9032", evidence_url: img.water, date: D(10) },
    ],
    SupplierPayment: [
      { id: "sp-1", supplier_id: "sup-1", supplier_name: suppliers[0].name, amount: 400000, method: "cash", note: "Partial settlement", date: D(14) },
      { id: "sp-2", supplier_id: "sup-3", supplier_name: suppliers[2].name, amount: 600000, method: "transfer", reference_number: "TXN-SP-4471", proof_url: img.oil, note: "Bank transfer", date: D(9) },
      { id: "sp-3", supplier_id: "sup-2", supplier_name: suppliers[1].name, amount: 250000, method: "transfer", reference_number: "TXN-SP-4490", proof_url: img.sugar, date: D(5) },
    ],
    StockAdjustment: [
      { id: "sa-1", product_id: P(0).id, product_name: P(0).name, quantity_change: 200, reason: "restock", source: suppliers[0].name, reference: "GR-001", date: D(20), created_by_name: uname(pickUser(admins, 0)) },
      { id: "sa-2", product_id: P(0).id, product_name: P(0).name, quantity_change: -50, reason: "sale", source: "Sales", reference: "SAL-0001", date: D(12), created_by_name: uname(pickUser(agents, 0)) },
      { id: "sa-3", product_id: P(0).id, product_name: P(0).name, quantity_change: -8, reason: "damage", source: "Store", reference: "Damaged in transit", date: D(6), created_by_name: uname(pickUser(managers, 0)) },
      { id: "sa-4", product_id: P(1).id, product_name: P(1).name, quantity_change: 150, reason: "restock", source: suppliers[2].name, reference: "GR-002", date: D(18), created_by_name: uname(pickUser(admins, 0)) },
      { id: "sa-5", product_id: P(2).id, product_name: P(2).name, quantity_change: 300, reason: "restock", source: suppliers[1].name, reference: "GR-003", date: D(15), created_by_name: uname(pickUser(admins, 0)) },
      { id: "sa-6", product_id: P(3).id, product_name: P(3).name, quantity_change: 250, reason: "restock", source: suppliers[0].name, reference: "GR-004", date: D(11), created_by_name: uname(pickUser(admins, 0)) },
      { id: "sa-7", product_id: P(4).id, product_name: P(4).name, quantity_change: 120, reason: "transfer_in", source: suppliers[3].name, reference: "GR-005", date: D(10), created_by_name: uname(pickUser(admins, 0)) },
      { id: "sa-8", product_id: P(5).id, product_name: P(5).name, quantity_change: 200, reason: "restock", source: suppliers[1].name, reference: "GR-006", date: D(9), created_by_name: uname(pickUser(admins, 0)) },
    ],
    Sale: sales,
    SaleItem: saleItems,
    StockTransfer: [
      { id: "st-1", from_name: uname(pickUser(admins, 0)), from_type: "admin", to_name: uname(pickUser(managers, 0)), to_type: "sales_manager", product_id: P(0).id, product_name: P(0).name, quantity: 80, payment_method: "cash", cash_amount: 960000, credit_amount: 0, date: D(16) },
      { id: "st-2", from_name: uname(pickUser(managers, 0)), from_type: "sales_manager", to_name: uname(pickUser(agents, 0)), to_type: "sales_agent", product_id: P(1).id, product_name: P(1).name, quantity: 40, payment_method: "credit", cash_amount: 0, credit_amount: 320000, date: D(8) },
      { id: "st-3", from_name: uname(pickUser(admins, 0)), from_type: "admin", to_name: uname(pickUser(agents, 1)), to_type: "sales_agent", product_id: P(4).id, product_name: P(4).name, quantity: 30, payment_method: "transfer", cash_amount: 0, credit_amount: 0, transfer_reference: "TXN-ST-7781", proof_url: img.water, date: D(5) },
      { id: "st-4", from_name: uname(pickUser(managers, 0)), from_type: "sales_manager", to_name: uname(pickUser(agents, 2)), to_type: "sales_agent", product_id: P(5).id, product_name: P(5).name, quantity: 25, payment_method: "split", cash_amount: 120000, credit_amount: 105000, date: D(3) },
    ],
    GroupTransfer: [
      { id: "gt-1", dispatch_id: DCH(2).id, manager_id: pickUser(admins, 0).id, manager_name: uname(pickUser(admins, 0)), product_id: P(4).id, product_name: P(4).name, quantity: 100, agent_ids: grpAgentIds, agent_names: grpAgentNames, note: "Group water campaign (from dispatch DCH-0003)", date: D(10) },
      { id: "gt-2", dispatch_id: "", manager_id: pickUser(managers, 0).id, manager_name: uname(pickUser(managers, 0)), product_id: P(0).id, product_name: P(0).name, quantity: 100, agent_ids: grpAgentIds, agent_names: grpAgentNames, note: "Northern zone team — rice campaign", date: D(6) },
    ],
    Return: [
      { id: "ret-1", dispatch_id: DCH(0).id, from_user_id: pickUser(agents, 0).id, from_name: uname(pickUser(agents, 0)), from_type: "sales_agent", to_user_id: pickUser(admins, 0).id, to_name: uname(pickUser(admins, 0)), to_type: "admin", product_id: P(0).id, product_name: P(0).name, quantity: 5, reason: "Expired stock returned by client", date: D(4) },
      { id: "ret-2", dispatch_id: DCH(3).id, from_user_id: pickUser(agents, 1).id, from_name: uname(pickUser(agents, 1)), from_type: "sales_agent", to_user_id: pickUser(managers, 0).id, to_name: uname(pickUser(managers, 0)), to_type: "sales_manager", product_id: P(2).id, product_name: P(2).name, quantity: 8, reason: "Damaged packaging", date: D(2) },
      { id: "ret-3", dispatch_id: "", from_user_id: pickUser(agents, 2).id, from_name: uname(pickUser(agents, 2)), from_type: "sales_agent", to_user_id: pickUser(admins, 0).id, to_name: uname(pickUser(admins, 0)), to_type: "admin", product_id: P(5).id, product_name: P(5).name, quantity: 3, reason: "Client cancelled order", date: D(0) },
    ],
    ClientPayment: [
      { id: "cp-1", client_id: C(0).id, client_name: C(0).name, amount: 100000, method: "cash", status: "confirmed", date: D(11) },
      { id: "cp-2", client_id: C(1).id, client_name: C(1).name, amount: 200000, method: "transfer", proof_url: img.oil, status: "confirmed", date: D(6) },
      { id: "cp-3", client_id: C(3).id, client_name: C(3).name, amount: 50000, method: "transfer", proof_url: img.sugar, status: "pending", date: D(1) },
      { id: "cp-4", client_id: C(2).id, client_name: C(2).name, amount: 20000, method: "cash", status: "confirmed", date: D(0) },
    ],
    Dispute: [
      { id: "dsp-1", code: "DSP-0001", dispatch_id: DCH(2).id, sale_id: sales[2].id, client_id: C(3).id, client_name: C(3).name, reason: "Short delivery — 2 units missing", status: "open", date: D(5) },
      { id: "dsp-2", code: "DSP-0002", dispatch_id: DCH(0).id, sale_id: sales[4].id, client_id: C(4).id, client_name: C(4).name, reason: "Transfer proof not accepted by client", status: "open", date: D(1) },
      { id: "dsp-3", code: "DSP-0003", sale_id: sales[0].id, client_id: C(0).id, client_name: C(0).name, reason: "Pricing discrepancy on invoice", status: "resolved", resolution: "Corrected invoice and credited 5,000", date: D(8) },
    ],
    DailyReport: [
      { id: "dr-1", agent_id: pickUser(agents, 0).id, agent_name: uname(pickUser(agents, 0)), report_date: D(1), summary: "Covered Kampala Mini Mart and Sarah's Supermarket. Rice and water moving fast.", sales_count: 2, total_cash: 100000, total_credit: 51000, status: "approved", manager_name: uname(pickUser(managers, 0)), approved_date: D(1) },
      { id: "dr-2", agent_id: pickUser(agents, 1).id, agent_name: uname(pickUser(agents, 1)), report_date: D(0), summary: "Oil transfer sale confirmed; sugar sale pending confirmation.", sales_count: 2, total_cash: 0, total_credit: 0, status: "submitted" },
      { id: "dr-3", agent_id: pickUser(agents, 2).id, agent_name: uname(pickUser(agents, 2)), report_date: D(0), summary: "Soap pack sale via transfer; flour combo pending.", sales_count: 2, total_cash: 30000, total_credit: 36000, status: "forwarded", manager_name: uname(pickUser(managers, 0)) },
    ],
    Dispatch: dispatches,
  };
}
