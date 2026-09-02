// Local seed data for the Distributor app. Replaces the data that used to be
// seeded into the Base44 backend and mirrors the shapes that the pages expect.
import productsCatalog from "../../docs/products.json";

export const SEED_USERS = [
  {
    id: "u-admin-1",
    phone: "+251911000001",
    full_name: "Selam Admin",
    role: "admin",
    email: "admin@distributor.app",
  },
  {
    id: "u-owner-1",
    phone: "+251911000002",
    full_name: "Yonas Owner",
    role: "owner",
    email: "owner@distributor.app",
  },
  {
    id: "u-mgr-1",
    phone: "+251911000003",
    full_name: "Hana Manager",
    role: "sales_manager",
    email: "manager@distributor.app",
  },
  {
    id: "u-store-1",
    phone: "+251911000007",
    full_name: "Tesfaye Store",
    role: "store_manager",
    email: "store@distributor.app",
  },
  {
    id: "u-agent-1",
    phone: "+251911000004",
    full_name: "Abebe Agent",
    role: "sales_agent",
    email: "agent1@distributor.app",
  },
  {
    id: "u-agent-2",
    phone: "+251911000005",
    full_name: "Kebede Agent",
    role: "sales_agent",
    email: "agent2@distributor.app",
  },
  {
    id: "u-agent-3",
    phone: "+251911000006",
    full_name: "Meseret Agent",
    role: "sales_agent",
    email: "agent3@distributor.app",
  },
];

// Demo login passwords (local-only mock), keyed by phone number.
export const SEED_CREDENTIALS = {
  "+251911000001": "password123",
  "+251911000002": "password123",
  "+251911000003": "password123",
  "+251911000004": "password123",
  "+251911000005": "password123",
  "+251911000006": "password123",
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
  const storeManagers = byRole("store_manager");
  const managers = byRole("sales_manager");
  const agents = byRole("sales_agent");
  const pickUser = (arr, i) => arr[i % Math.max(1, arr.length)] || null;
  const uname = (u) => (u && (u.full_name || u.phone)) || "—";

  const suppliers = [
    { name: "Dachi Food Industry", phone: "+256701111222", premium: true, payable_balance: 450000 },
  ];

  const priceBase = {
    "Sweet Products": { sell: 18000, acq: 12000 },
    "Canned Foods": { sell: 10000, acq: 6800 },
    "Condiments & Sauces": { sell: 14000, acq: 9500 },
    "Vinegar & Cooking Essentials": { sell: 12000, acq: 8000 },
    "Tomato Product": { sell: 11000, acq: 7400 },
  };

  const parseUnit = (packaging) => {
    const units = [
      { re: /(\d+(?:\.\d+)?)\s*(ml|ML)\b/, t: "ml" },
      { re: /(\d+(?:\.\d+)?)\s*(kg)\b/, t: "kilo" },
      { re: /(\d+(?:\.\d+)?)\s*(gm|g)\b/, t: "gram" },
      { re: /(\d+(?:\.\d+)?)\s*([Ll])\b/, t: "liter" },
      { re: /(\d+(?:\.\d+)?)\s*(oz)\b/, t: "other", piece: true },
    ];
    for (const u of units) {
      const m = u.re.exec(packaging);
      if (m) {
        if (u.piece) return { unit_type: "piece", unit_size: 1 };
        return { unit_type: u.t, unit_size: Number(m[1]) };
      }
    }
    return { unit_type: "pack", unit_size: 1 };
  };

  const products = productsCatalog.map((cat, i) => {
    const base = priceBase[cat.category] || { sell: 10000, acq: 7000 };
    const selling = base.sell + ((i * 7) % 5) * 1000;
    const unit = parseUnit(cat.packaging);
    const slug = `${cat.name} ${unit.unit_size !== 1 ? unit.unit_size + unit.unit_type : ""}`
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return {
      id: `p-${i + 1}`,
      name: cat.name,
      sku: slug.slice(0, 28) || `PRD-${i + 1}`,
      unit_type: unit.unit_type,
      unit_size: unit.unit_size,
      selling_price: selling,
      acquisition_cost: Math.round(selling * 0.68),
      stock_quantity: 120 + ((i * 37) % 500),
      image_url: cat.image,
      category: cat.category,
      description: cat.description,
      moq: cat.moq,
      packaging: cat.packaging,
    };
  });
  const P = (i) => products[i];

  const clients = [
    { id: "c-1", name: "Addis Mini Mart", phone: "+251772100001", type: "shop", credit_limit: 500000, balance: 180000, status: "approved", registered_by_id: pickUser(agents, 0).id },
    { id: "c-2", name: "Merkato Supermarket", phone: "+251772100002", type: "supermarket", credit_limit: 1000000, balance: 420000, status: "approved", registered_by_id: pickUser(agents, 0).id },
    { id: "c-3", name: "Dawit Tadesse", phone: "+251772100003", type: "individual", credit_limit: 100000, balance: 35000, status: "approved", registered_by_id: pickUser(agents, 1).id },
    { id: "c-4", name: "Bole Trading Store", phone: "+251772100004", type: "shop", credit_limit: 300000, balance: 95000, status: "unapproved", registered_by_id: pickUser(managers, 0).id },
    { id: "c-5", name: "Liya Alemayehu", phone: "+251772100005", type: "individual", credit_limit: 80000, balance: 12000, status: "approved", registered_by_id: pickUser(agents, 2).id },
  ];
  const C = (i) => clients[i];

  const distributors = [
    { id: "d-1", name: "Alem Bekele", phone: "+251772200001", address: "Addis Ababa", credit_limit: 200000, balance: 60000 },
    { id: "d-2", name: "Mekdes Hailu", phone: "+251772200002", address: "Bahir Dar", credit_limit: 150000, balance: 25000 },
    { id: "d-3", name: "Tewodros Girmay", phone: "+251772200003", address: "Hawassa", credit_limit: 180000, balance: 40000 },
  ];

  const unitOf = (p) =>
    `${p.unit_size && p.unit_size !== 1 ? p.unit_size + " " : ""}${p.unit_type || "piece"}`;
  const grpAgents = agents.slice(0, 2);

  const dispatchSeed = [
    {
      id: "dch-1", code: "DCH-0001", from: pickUser(admins, 0), from_type: "admin",
      manager: managers[0], agentList: grpAgents,
      items: [{ p: P(0), qty: 150 }, { p: P(1), qty: 120 }],
      payment_method: "cash", date: D(16),
      status: "accepted", note: `${P(0).name} & ${P(1).name} for northern route`,
    },
    {
      id: "dch-2", code: "DCH-0002", from: pickUser(storeManagers, 0), from_type: "store_manager",
      manager: managers[0], agentList: [agents[2]],
      items: [{ p: P(2), qty: 200 }, { p: P(3), qty: 120 }, { p: P(4), qty: 100 }],
      payment_method: "credit", date: D(14),
      status: "accepted", note: `${P(2).name}, ${P(3).name} & ${P(4).name} campaign on credit`,
    },
    {
      id: "dch-3", code: "DCH-0003", from: pickUser(admins, 0), from_type: "admin",
      manager: managers[0], agentList: grpAgents,
      items: [{ p: P(4), qty: 100 }],
      payment_method: "transfer", date: D(10),
      status: "pending", note: `Group ${P(4).name} campaign`,
    },
    {
      id: "dch-4", code: "DCH-0004", from: pickUser(storeManagers, 0), from_type: "store_manager",
      type: "individual",
      distributor: distributors[2],
      manager: managers[0], agentList: [agents[1]],
      items: [{ p: P(2), qty: 40 }],
      payment_method: "split", date: D(8),
      status: "completed", note: `${P(2).name} dispatch`,
      validated: true, validated_by: pickUser(storeManagers, 0), validated_date: D(7),
      is_closed: true, closed_by: pickUser(storeManagers, 0), closed_at: D(7),
    },
  ];

  const dispatches = dispatchSeed.map((s) => {
    const totalQty = s.items.reduce((a, it) => a + it.qty, 0);
    const totalValue = s.items.reduce((a, it) => a + it.qty * it.p.selling_price, 0);
    const credit =
      s.payment_method === "credit"
        ? totalValue
        : s.payment_method === "split"
          ? Math.round(totalValue / 2)
          : 0;
    const cash =
      s.payment_method === "cash"
        ? totalValue
        : s.payment_method === "split"
          ? totalValue - credit
          : 0;
    return {
      id: s.id,
      code: s.code,
      from_user_id: s.from.id,
      from_name: uname(s.from),
      from_type: s.from_type,
      type: s.type || "in_house",
      distributor_id: s.distributor?.id || "",
      distributor_name: s.distributor ? s.distributor.name : "",
      manager_id: s.manager.id,
      manager_name: uname(s.manager),
      manager_type: "sales_manager",
      agent_ids: s.agentList.map((a) => a.id).join(","),
      agent_names: s.agentList.map(uname).join(", "),
      product_count: s.items.length,
      product_name:
        s.items.length === 1 ? s.items[0].p.name : `${s.items.length} products`,
      unit:
        s.items.length === 1 ? unitOf(s.items[0].p) : "mixed",
      quantity: totalQty,
      payment_method: s.type === "individual" ? s.payment_method : "",
      cash_amount: s.type === "individual" ? cash : 0,
      credit_amount: s.type === "individual" ? credit : 0,
      transfer_reference:
        s.type === "individual" && s.payment_method === "transfer"
          ? "TXN-DCH-3301"
          : "",
      proof_url:
        s.type === "individual" && s.payment_method === "transfer"
          ? P(4).image_url
          : "",
      status: s.status,
      validated: !!s.validated,
      validated_by: s.validated ? uname(s.validated_by) : "",
      validated_date: s.validated_date || "",
      is_closed: !!s.is_closed,
      closed_by: s.is_closed ? uname(s.closed_by) : "",
      closed_at: s.closed_at || "",
      note: s.note,
      date: s.date,
    };
  });
  const DCH = (i) => dispatches[i];

  // Group movements are assigned per in-house dispatch: each dispatch that has
  // a sales manager + sales agents produces one group-movement record per
  // product line, so the dispatch's "Group movements" tab and /group-transfers
  // both show the same team movement.
  const groupTransfers = [];
  dispatchSeed.forEach((s) => {
    if (s.type === "individual") return;
    const teamIds = s.agentList.map((a) => a.id).join(",");
    const teamNames = s.agentList.map(uname).join(", ");
    s.items.forEach((it, j) => {
      groupTransfers.push({
        id: `gt-${s.id}-${j + 1}`,
        dispatch_id: s.id,
        dispatch_code: s.code,
        manager_id: s.manager.id,
        manager_name: uname(s.manager),
        product_id: it.p.id,
        product_name: it.p.name,
        quantity: it.qty,
        agent_ids: teamIds,
        agent_names: teamNames,
        note: `Team movement for ${s.code} — ${it.p.name}`,
        date: s.date,
      });
    });
  });

  const dispatchItems = [];
  dispatchSeed.forEach((s, i) =>
    s.items.forEach((it, j) => {
      dispatchItems.push({
        id: `di-${i + 1}-${j + 1}`,
        dispatch_id: dispatches[i].id,
        dispatch_code: dispatches[i].code,
        product_id: it.p.id,
        product_name: it.p.name,
        unit: unitOf(it.p),
        quantity: it.qty,
        validated: !!dispatches[i].validated,
        validated_by: dispatches[i].validated_by,
        validated_date: dispatches[i].validated_date,
      });
    }),
  );

  const salesData = [
    { code: "SAL-0001", seller: pickUser(agents, 0), client: C(0), items: [{ p: P(0), qty: 70, price: P(0).selling_price }], share: { cash: 0.5, credit: 0.5 }, conf: "confirmed", tStatus: "none", date: D(12) },
    { code: "SAL-0002", seller: pickUser(agents, 1), client: C(1), items: [{ p: P(1), qty: 30, price: P(1).selling_price }, { p: P(2), qty: 25, price: P(2).selling_price }], share: { transfer: 1 }, conf: "confirmed", tStatus: "confirmed", date: D(10) },
    { code: "SAL-0003", seller: pickUser(agents, 1), client: C(3), items: [{ p: P(2), qty: 40, price: P(2).selling_price }], share: { cash: 0.5, credit: 0.5 }, conf: "pending", tStatus: "none", date: D(7) },
    { code: "SAL-0004", seller: pickUser(agents, 0), client: C(2), items: [{ p: P(3), qty: 25, price: P(3).selling_price }], share: { credit: 1 }, conf: "confirmed", tStatus: "none", date: D(6) },
    { code: "SAL-0005", seller: pickUser(agents, 2), client: C(4), items: [{ p: P(4), qty: 30, price: P(4).selling_price }], share: { transfer: 1 }, conf: "pending", tStatus: "pending", date: D(2) },
    { code: "SAL-0006", seller: pickUser(agents, 0), client: C(1), items: [{ p: P(0), qty: 30, price: P(0).selling_price }, { p: P(4), qty: 20, price: P(4).selling_price }], share: { cash: 0.5, credit: 0.5 }, conf: "confirmed", tStatus: "none", date: D(1) },
    { code: "SAL-0007", seller: pickUser(agents, 1), client: C(0), items: [{ p: P(1), qty: 25, price: P(1).selling_price }], share: { transfer: 1 }, conf: "confirmed", tStatus: "confirmed", date: D(0) },
    { code: "SAL-0008", seller: pickUser(agents, 2), client: C(3), items: [{ p: P(3), qty: 20, price: P(3).selling_price }, { p: P(4), qty: 15, price: P(4).selling_price }], share: { cash: 0.5, credit: 0.5 }, conf: "pending", tStatus: "none", date: D(0) },
  ];

  const dispatchRef = [
    { id: DCH(0).id, code: DCH(0).code },
    { id: DCH(1).id, code: DCH(1).code },
    { id: DCH(3).id, code: DCH(3).code },
    null,
    null,
    null,
    { id: DCH(1).id, code: DCH(1).code },
    null,
  ];
  const sales = salesData.map((s, i) => {
    const total = s.items.reduce((a, it) => a + it.qty * it.price, 0);
    const summary = s.items.map((it) => `${it.p.name} x${it.qty}`).join(", ");
    const cash = Math.round(total * (s.share.cash || 0));
    const credit = Math.round(total * (s.share.credit || 0));
    const transfer = total - cash - credit;
    return {
      id: `sale-${i + 1}`,
      code: s.code,
      dispatch_id: dispatchRef[i]?.id || "",
      dispatch_code: dispatchRef[i]?.code || "",
      seller_id: s.seller.id,
      seller_name: uname(s.seller),
      seller_type: "agent",
      client_id: s.client.id,
      client_name: s.client.name,
      product_id: s.items[0].p.id,
      product_name: summary,
      quantity: s.items.reduce((a, it) => a + it.qty, 0),
      unit_price: s.items[0].price,
      cash_amount: cash,
      credit_amount: credit,
      transfer_amount: transfer,
      transfer_proof_url: transfer > 0 ? s.items[0].p.image_url : "",
      total_amount: total,
      confirmation_status: s.conf,
      transfer_status: s.tStatus,
      client_approved: s.conf === "confirmed",
      client_approved_by:
        s.conf === "confirmed" ? uname(s.seller) : "",
      client_approved_date: s.conf === "confirmed" ? s.date : "",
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
      { id: "gr-1", supplier_id: "sup-1", supplier_name: suppliers[0].name, product_id: P(0).id, product_name: P(0).name, quantity: 200, unit_cost: P(0).acquisition_cost, cash_amount: Math.round(P(0).acquisition_cost * 200 * (2 / 3)), credit_amount: P(0).acquisition_cost * 200 - Math.round(P(0).acquisition_cost * 200 * (2 / 3)), transfer_amount: 0, evidence_url: P(0).image_url, date: D(20) },
      { id: "gr-2", supplier_id: "sup-1", supplier_name: suppliers[0].name, product_id: P(1).id, product_name: P(1).name, quantity: 150, unit_cost: P(1).acquisition_cost, cash_amount: 0, credit_amount: 0, transfer_amount: P(1).acquisition_cost * 150, transfer_reference: "TXN-GR-8821", evidence_url: P(1).image_url, date: D(18) },
      { id: "gr-3", supplier_id: "sup-1", supplier_name: suppliers[0].name, product_id: P(2).id, product_name: P(2).name, quantity: 300, unit_cost: P(2).acquisition_cost, cash_amount: Math.round(P(2).acquisition_cost * 300 * (2 / 3)), credit_amount: P(2).acquisition_cost * 300 - Math.round(P(2).acquisition_cost * 300 * (2 / 3)), transfer_amount: 0, evidence_url: P(2).image_url, date: D(15) },
      { id: "gr-4", supplier_id: "sup-1", supplier_name: suppliers[0].name, product_id: P(4).id, product_name: P(4).name, quantity: 120, unit_cost: P(4).acquisition_cost, cash_amount: 0, credit_amount: 0, transfer_amount: P(4).acquisition_cost * 120, transfer_reference: "TXN-GR-9032", evidence_url: P(4).image_url, date: D(10) },
    ],
    GoodsReceiptItem: [
      { id: "gri-1", goods_receipt_id: "gr-1", product_id: P(0).id, product_name: P(0).name, quantity: 200, unit_cost: P(0).acquisition_cost, line_total: P(0).acquisition_cost * 200 },
      { id: "gri-2", goods_receipt_id: "gr-2", product_id: P(1).id, product_name: P(1).name, quantity: 150, unit_cost: P(1).acquisition_cost, line_total: P(1).acquisition_cost * 150 },
      { id: "gri-3", goods_receipt_id: "gr-3", product_id: P(2).id, product_name: P(2).name, quantity: 300, unit_cost: P(2).acquisition_cost, line_total: P(2).acquisition_cost * 300 },
      { id: "gri-4", goods_receipt_id: "gr-4", product_id: P(4).id, product_name: P(4).name, quantity: 120, unit_cost: P(4).acquisition_cost, line_total: P(4).acquisition_cost * 120 },
    ],
    SupplierPayment: [
      { id: "sp-1", supplier_id: "sup-1", supplier_name: suppliers[0].name, amount: 400000, method: "cash", note: "Partial settlement", date: D(14) },
      { id: "sp-2", supplier_id: "sup-1", supplier_name: suppliers[0].name, amount: 600000, method: "transfer", reference_number: "TXN-SP-4471", proof_url: P(1).image_url, note: "Bank transfer", date: D(9) },
      { id: "sp-3", supplier_id: "sup-1", supplier_name: suppliers[0].name, amount: 250000, method: "transfer", reference_number: "TXN-SP-4490", proof_url: P(2).image_url, date: D(5) },
    ],
    SupplierPayableAdjustment: [
      { id: "spa-1", supplier_id: "sup-1", supplier_name: suppliers[0].name, amount_change: 450000, reason: "opening_balance", reference: "Opening balance", date: D(22), created_by_name: uname(pickUser(admins, 0)) },
      { id: "spa-2", supplier_id: "sup-1", supplier_name: suppliers[0].name, amount_change: 950000, reason: "purchase", reference: "Goods receipts credit", date: D(18), created_by_name: uname(pickUser(admins, 0)) },
      { id: "spa-3", supplier_id: "sup-1", supplier_name: suppliers[0].name, amount_change: -400000, reason: "payment", reference: "SP-001", date: D(14), created_by_name: uname(pickUser(admins, 0)) },
      { id: "spa-4", supplier_id: "sup-1", supplier_name: suppliers[0].name, amount_change: -600000, reason: "payment", reference: "SP-002 (TXN-SP-4471)", date: D(9), created_by_name: uname(pickUser(admins, 0)) },
      { id: "spa-5", supplier_id: "sup-1", supplier_name: suppliers[0].name, amount_change: -250000, reason: "payment", reference: "SP-003 (TXN-SP-4490)", date: D(5), created_by_name: uname(pickUser(admins, 0)) },
    ],
    StockAdjustment: [
      { id: "sa-1", product_id: P(0).id, product_name: P(0).name, quantity_change: 200, reason: "restock", source: suppliers[0].name, reference: "GR-001", date: D(20), created_by_name: uname(pickUser(admins, 0)) },
      { id: "sa-2", product_id: P(0).id, product_name: P(0).name, quantity_change: -50, reason: "sale", source: "Sales", reference: "SAL-0001", date: D(12), created_by_name: uname(pickUser(agents, 0)) },
      { id: "sa-3", product_id: P(0).id, product_name: P(0).name, quantity_change: -8, reason: "damage", source: "Store", reference: "Damaged in transit", date: D(6), created_by_name: uname(pickUser(managers, 0)) },
      { id: "sa-4", product_id: P(1).id, product_name: P(1).name, quantity_change: 150, reason: "restock", source: suppliers[0].name, reference: "GR-002", date: D(18), created_by_name: uname(pickUser(admins, 0)) },
      { id: "sa-5", product_id: P(2).id, product_name: P(2).name, quantity_change: 300, reason: "restock", source: suppliers[0].name, reference: "GR-003", date: D(15), created_by_name: uname(pickUser(admins, 0)) },
      { id: "sa-6", product_id: P(3).id, product_name: P(3).name, quantity_change: 250, reason: "restock", source: suppliers[0].name, reference: "GR-004", date: D(11), created_by_name: uname(pickUser(admins, 0)) },
      { id: "sa-7", product_id: P(4).id, product_name: P(4).name, quantity_change: 120, reason: "transfer_in", source: suppliers[0].name, reference: "GR-005", date: D(10), created_by_name: uname(pickUser(admins, 0)) },
      { id: "sa-8", product_id: P(5).id, product_name: P(5).name, quantity_change: 200, reason: "restock", source: suppliers[0].name, reference: "GR-006", date: D(9), created_by_name: uname(pickUser(admins, 0)) },
    ],
    Sale: sales,
    SaleItem: saleItems,
    StockTransfer: [
      { id: "st-1", from_name: uname(pickUser(admins, 0)), from_type: "admin", to_name: uname(pickUser(managers, 0)), to_type: "sales_manager", product_id: P(0).id, product_name: P(0).name, quantity: 80, payment_method: "cash", cash_amount: P(0).selling_price * 80, credit_amount: 0, date: D(16) },
      { id: "st-2", from_name: uname(pickUser(managers, 0)), from_type: "sales_manager", to_name: uname(pickUser(agents, 0)), to_type: "sales_agent", product_id: P(1).id, product_name: P(1).name, quantity: 40, payment_method: "credit", cash_amount: 0, credit_amount: P(1).selling_price * 40, date: D(8) },
      { id: "st-3", from_name: uname(pickUser(admins, 0)), from_type: "admin", to_name: uname(pickUser(agents, 1)), to_type: "sales_agent", product_id: P(4).id, product_name: P(4).name, quantity: 30, payment_method: "transfer", cash_amount: 0, credit_amount: 0, transfer_reference: "TXN-ST-7781", proof_url: P(4).image_url, date: D(5) },
      { id: "st-4", from_name: uname(pickUser(managers, 0)), from_type: "sales_manager", to_name: uname(pickUser(agents, 2)), to_type: "sales_agent", product_id: P(5).id, product_name: P(5).name, quantity: 25, payment_method: "split", cash_amount: Math.round((P(5).selling_price * 25) / 2), credit_amount: P(5).selling_price * 25 - Math.round((P(5).selling_price * 25) / 2), date: D(3) },
    ],
    GroupTransfer: groupTransfers,
    Return: [
      { id: "ret-1", dispatch_id: DCH(0).id, dispatch_code: DCH(0).code, from_user_id: pickUser(agents, 0).id, from_name: uname(pickUser(agents, 0)), from_type: "sales_agent", to_user_id: "", to_name: "", to_type: "admin", product_id: P(0).id, product_name: P(0).name, quantity: 5, status: "approved", approved_by: uname(pickUser(storeManagers, 0)), approved_date: D(4), reject_reason: "", reason: "Expired stock returned by client", date: D(4) },
      { id: "ret-2", dispatch_id: DCH(3).id, dispatch_code: DCH(3).code, from_user_id: pickUser(agents, 1).id, from_name: uname(pickUser(agents, 1)), from_type: "sales_agent", to_user_id: "", to_name: "", to_type: "admin", product_id: P(2).id, product_name: P(2).name, quantity: 8, status: "pending", approved_by: "", approved_date: "", reject_reason: "", reason: "Damaged packaging", date: D(2) },
      { id: "ret-3", dispatch_id: DCH(2).id, dispatch_code: DCH(2).code, from_user_id: pickUser(agents, 2).id, from_name: uname(pickUser(agents, 2)), from_type: "sales_agent", to_user_id: "", to_name: "", to_type: "admin", product_id: P(5).id, product_name: P(5).name, quantity: 3, status: "rejected", approved_by: uname(pickUser(storeManagers, 0)), approved_date: D(0), reject_reason: "Outside the 7-day return window", reason: "Client cancelled order", date: D(0) },
      { id: "ret-4", dispatch_id: DCH(0).id, dispatch_code: DCH(0).code, from_user_id: pickUser(agents, 0).id, from_name: uname(pickUser(agents, 0)), from_type: "sales_agent", to_user_id: "", to_name: "", to_type: "admin", product_id: P(1).id, product_name: P(1).name, quantity: 2, status: "pending", approved_by: "", approved_date: "", reject_reason: "", reason: "Unsold bottles returned at end of day", date: D(1) },
    ],
    ClientPayment: [
      { id: "cp-1", client_id: C(0).id, client_name: C(0).name, amount: 100000, method: "cash", status: "confirmed", dispatch_id: DCH(0).id, dispatch_code: DCH(0).code, date: D(11) },
      { id: "cp-2", client_id: C(1).id, client_name: C(1).name, amount: 200000, method: "transfer", proof_url: P(1).image_url, status: "confirmed", dispatch_id: DCH(1).id, dispatch_code: DCH(1).code, date: D(6) },
      { id: "cp-3", client_id: C(3).id, client_name: C(3).name, amount: 50000, method: "transfer", proof_url: P(2).image_url, status: "pending", dispatch_id: DCH(3).id, dispatch_code: DCH(3).code, date: D(1) },
      { id: "cp-4", client_id: C(2).id, client_name: C(2).name, amount: 20000, method: "cash", status: "confirmed", dispatch_id: DCH(2).id, dispatch_code: DCH(2).code, date: D(0) },
    ],
    Dispute: [
      { id: "dsp-1", code: "DSP-0001", dispatch_id: DCH(2).id, dispatch_code: DCH(2).code, sale_id: sales[2].id, client_id: C(3).id, client_name: C(3).name, reason: "Short delivery — 2 units missing", status: "open", date: D(5) },
      { id: "dsp-2", code: "DSP-0002", dispatch_id: DCH(0).id, dispatch_code: DCH(0).code, sale_id: sales[4].id, client_id: C(4).id, client_name: C(4).name, reason: "Transfer proof not accepted by client", status: "open", date: D(1) },
      { id: "dsp-3", code: "DSP-0003", sale_id: sales[0].id, client_id: C(0).id, client_name: C(0).name, reason: "Pricing discrepancy on invoice", status: "resolved", resolution: "Corrected invoice and credited 5,000", date: D(8) },
    ],
    DailyReport: [
      { id: "dr-1", agent_id: pickUser(agents, 0).id, agent_name: uname(pickUser(agents, 0)), report_date: D(1), summary: `Covered Addis Mini Mart and Merkato Supermarket. ${P(0).name} and ${P(4).name} moving fast.`, sales_count: 2, total_cash: 94500, total_credit: 94500, total_transfer: 0, status: "approved", dispatch_id: DCH(0).id, dispatch_code: DCH(0).code, manager_name: uname(pickUser(managers, 0)), approved_date: D(1) },
      { id: "dr-2", agent_id: pickUser(agents, 1).id, agent_name: uname(pickUser(agents, 1)), report_date: D(0), summary: `${P(1).name} transfer sale confirmed; ${P(2).name} sale pending confirmation.`, sales_count: 2, total_cash: 0, total_credit: 0, total_transfer: P(1).selling_price * 8 + P(2).selling_price * 5, status: "submitted", dispatch_id: DCH(1).id, dispatch_code: DCH(1).code },
      { id: "dr-3", agent_id: pickUser(agents, 2).id, agent_name: uname(pickUser(agents, 2)), report_date: D(0), summary: `${P(5).name} pack sale via transfer; ${P(3).name} combo pending.`, sales_count: 2, total_cash: Math.round((P(3).selling_price * 8 + P(5).selling_price * 2) / 2), total_credit: (P(3).selling_price * 8 + P(5).selling_price * 2) - Math.round((P(3).selling_price * 8 + P(5).selling_price * 2) / 2), total_transfer: 0, status: "forwarded", dispatch_id: DCH(2).id, dispatch_code: DCH(2).code, manager_name: uname(pickUser(managers, 0)) },
    ],
    Dispatch: dispatches,
    DispatchItem: dispatchItems,
    Notification: [
      {
        id: "nt-1",
        type: "dispatch_missing",
        title: "Unaccounted stock — DCH-0003",
        message: `Dispatch DCH-0003: 100 ${P(4).name} unaccounted (dispatched 100, sold 0, returned 0).`,
        user_id: pickUser(storeManagers, 0).id,
        user_name: uname(pickUser(storeManagers, 0)),
        dispatch_id: DCH(2).id,
        dispatch_code: DCH(2).code,
        is_read: false,
        date: D(6),
      },
      {
        id: "nt-2",
        type: "return_recorded",
        title: "Return on DCH-0001",
        message: `Return of 5 ${P(0).name} recorded on DCH-0001 — pending validation.`,
        user_id: pickUser(storeManagers, 0).id,
        user_name: uname(pickUser(storeManagers, 0)),
        dispatch_id: DCH(0).id,
        dispatch_code: DCH(0).code,
        is_read: false,
        date: D(4),
      },
      {
        id: "nt-3",
        type: "dispatch_validated",
        title: "DCH-0004 validated",
        message: `Dispatch DCH-0004 fully validated by ${uname(pickUser(storeManagers, 0))}.`,
        user_id: pickUser(storeManagers, 0).id,
        user_name: uname(pickUser(storeManagers, 0)),
        dispatch_id: DCH(3).id,
        dispatch_code: DCH(3).code,
        is_read: true,
        date: D(7),
      },
    ],
  };
}
