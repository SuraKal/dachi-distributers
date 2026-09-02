// Seeder for DistriFlow. Run via the exec sandbox:
//   const seed = require('./base44/seed.js'); await seed(base44);
// Clears every business entity (keeps Users) and inserts fresh, up-to-date
// sample data covering all features: product units + images, stock history,
// transfer-proof stock transfers, group movements, from/to-user returns,
// unique sale & dispute codes, link/file proofs, daily reports, etc.
module.exports = async function seed(base44) {
  const D = (offset) => {
    const d = new Date(2026, 7, 30);
    d.setDate(d.getDate() - offset);
    return d.toISOString().slice(0, 10);
  };
  const pad = (n) => String(n).padStart(4, "0");

  // --- clear all business data (Users are left intact) ---
  const entitiesToClear = [
    "Supplier",
    "Product",
    "Client",
    "IndividualDistributor",
    "GoodsReceipt",
    "GoodsReceiptItem",
    "SupplierPayment",
    "SupplierPayableAdjustment",
    "StockAdjustment",
    "Sale",
    "SaleItem",
    "StockTransfer",
    "GroupTransfer",
    "Return",
    "ClientPayment",
    "Dispute",
    "DailyReport",
    "Dispatch",
    "DispatchItem",
    "Notification",
  ];
  for (const name of entitiesToClear) {
    try {
      await base44.entities[name].deleteMany({});
    } catch (e) {
      /* ignore */
    }
  }

  // --- users (read-only) for returns / group movements / sellers ---
  const users = await base44.entities.User.list().catch(() => []);
  const agents = users.filter((u) => u.role === "sales_agent");
  const managers = users.filter((u) => u.role === "sales_manager");
  const admins = users.filter((u) => u.role === "admin" || u.role === "owner");
  const pickUser = (arr, i) =>
    arr[i % Math.max(1, arr.length)] ||
    users[i % Math.max(1, users.length)] ||
    null;
  const uname = (u) => (u && (u.full_name || u.email)) || "—";

  // --- suppliers ---
  const suppliers = await base44.entities.Supplier.bulkCreate([
    {
      name: "Dachi Food Industry",
      phone: "+256701111222",
      premium: true,
      payable_balance: 450000,
    },
  ]);

  // --- products (unit type + size + image) ---
  const products = await base44.entities.Product.bulkCreate([
    {
      name: "Long Grain Rice",
      sku: "RICE-5KG",
      unit_type: "kilo",
      unit_size: 5,
      selling_price: 12000,
      acquisition_cost: 9000,
      stock_quantity: 480,
      image_url:
        "https://media.base44.com/images/public/6a914d3f9779f9760f9354d5/59798e00a_generated_image.png",
    },
    {
      name: "Cooking Oil",
      sku: "OIL-2L",
      unit_type: "liter",
      unit_size: 2,
      selling_price: 8000,
      acquisition_cost: 6000,
      stock_quantity: 290,
      image_url:
        "https://media.base44.com/images/public/6a914d3f9779f9760f9354d5/a8143692a_generated_image.png",
    },
    {
      name: "Granulated Sugar",
      sku: "SUG-1KG",
      unit_type: "kilo",
      unit_size: 1,
      selling_price: 5000,
      acquisition_cost: 3500,
      stock_quantity: 760,
      image_url:
        "https://media.base44.com/images/public/6a914d3f9779f9760f9354d5/62c6780e0_generated_image.png",
    },
    {
      name: "Wheat Flour",
      sku: "FLR-2KG",
      unit_type: "kilo",
      unit_size: 2,
      selling_price: 6000,
      acquisition_cost: 4200,
      stock_quantity: 540,
      image_url:
        "https://media.base44.com/images/public/6a914d3f9779f9760f9354d5/e326747a5_generated_image.png",
    },
    {
      name: "Packaged Water",
      sku: "WTR-12PK",
      unit_type: "carton",
      unit_size: 12,
      selling_price: 15000,
      acquisition_cost: 10000,
      stock_quantity: 190,
      image_url:
        "https://media.base44.com/images/public/6a914d3f9779f9760f9354d5/a52bd0c20_generated_image.png",
    },
    {
      name: "Detergent Soap",
      sku: "SOAP-6PK",
      unit_type: "pack",
      unit_size: 6,
      selling_price: 9000,
      acquisition_cost: 6500,
      stock_quantity: 380,
      image_url:
        "https://media.base44.com/images/public/6a914d3f9779f9760f9354d5/91f0870f0_generated_image.png",
    },
  ]);
  const P = (i) => products[i];

  // --- individual distributors ---
  const distributors = await base44.entities.IndividualDistributor.bulkCreate([
    {
      name: "Alem Bekele",
      phone: "+251772200001",
      address: "Addis Ababa",
      credit_limit: 200000,
      balance: 60000,
    },
    {
      name: "Mekdes Hailu",
      phone: "+251772200002",
      address: "Bahir Dar",
      credit_limit: 150000,
      balance: 25000,
    },
    {
      name: "Tewodros Girmay",
      phone: "+251772200003",
      address: "Hawassa",
      credit_limit: 180000,
      balance: 40000,
    },
  ]);

  // --- dispatches (admin/store manager distribute stock to a sales team) ---
  const unitOf = (p) =>
    `${p.unit_size && p.unit_size !== 1 ? p.unit_size + " " : ""}${p.unit_type || "piece"}`;
  const grpAgents = agents.length >= 2 ? agents.slice(0, 2) : users.slice(0, 2);
  const grpAgentIds = grpAgents.map((a) => a.id).join(",");
  const grpAgentNames = grpAgents.map(uname).join(", ");
  const storeManagers = users.filter((u) => u.role === "store_manager");
  const storePick = storeManagers.length
    ? pickUser(storeManagers, 0)
    : pickUser(admins, 0);
  const dispatchSeed = [
    {
      code: "DCH-0001",
      from: pickUser(admins, 0),
      from_type: "admin",
      manager: managers[0],
      agentList: grpAgents,
      items: [{ p: P(0), qty: 80 }, { p: P(1), qty: 60 }],
      payment_method: "cash",
      date: D(16),
      status: "accepted",
      note: "Rice & oil for northern route",
    },
    {
      code: "DCH-0002",
      from: storePick,
      from_type: storePick ? "store_manager" : "admin",
      manager: managers[0],
      agentList: agents.length ? [agents[2]] : grpAgents,
      items: [
        { p: P(2), qty: 100 },
        { p: P(4), qty: 60 },
      ],
      payment_method: "credit",
      date: D(14),
      status: "accepted",
      note: "Sugar & water campaign on credit",
    },
    {
      code: "DCH-0003",
      from: pickUser(admins, 0),
      from_type: "admin",
      manager: managers[0],
      agentList: grpAgents,
      items: [{ p: P(4), qty: 100 }],
      payment_method: "transfer",
      transfer_reference: "TXN-DCH-3301",
      proof_url:
        "https://media.base44.com/images/public/6a914d3f9779f9760f9354d5/a52bd0c20_generated_image.png",
      date: D(10),
      status: "pending",
      note: "Group water campaign",
    },
    {
      code: "DCH-0004",
      from: storePick,
      from_type: storePick ? "store_manager" : "admin",
      type: "individual",
      distributor: distributors[2],
      manager: managers[0],
      agentList: agents.length ? [agents[1]] : grpAgents,
      items: [{ p: P(2), qty: 40 }],
      payment_method: "split",
      date: D(8),
      status: "completed",
      note: "Sugar dispatch",
      validated: true,
      validated_by: storePick ? uname(storePick) : uname(pickUser(admins, 0)),
      validated_date: D(7),
      is_closed: true,
      closed_by: storePick ? uname(storePick) : uname(pickUser(admins, 0)),
      closed_at: D(7),
    },
  ];
  const dispatches = await base44.entities.Dispatch.bulkCreate(
    dispatchSeed.map((s) => {
      const totalQty = s.items.reduce((a, it) => a + it.qty, 0);
      const totalValue = s.items.reduce(
        (a, it) => a + it.qty * it.p.selling_price,
        0,
      );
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
        code: s.code,
        from_user_id: (s.from || {}).id || "",
        from_name: uname(s.from),
        from_type: s.from_type,
        type: s.type || "in_house",
        distributor_id: (s.distributor || {}).id || "",
        distributor_name: s.distributor ? s.distributor.name : "",
        manager_id: (s.manager || {}).id || "",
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
          s.type === "individual" ? s.transfer_reference || "" : "",
        proof_url: s.type === "individual" ? s.proof_url || "" : "",
        status: s.status,
        validated: !!s.validated,
        validated_by: s.validated_by || "",
        validated_date: s.validated_date || "",
        is_closed: !!s.is_closed,
        closed_by: s.closed_by || "",
        closed_at: s.closed_at || "",
        note: s.note,
        date: s.date,
      };
    }),
  );
  const DCH = (i) => dispatches[i];

  const dispatchItems = [];
  dispatchSeed.forEach((s, i) =>
    s.items.forEach((it, j) => {
      dispatchItems.push({
        dispatch_id: dispatches[i].id,
        dispatch_code: dispatches[i].code,
        product_id: it.p.id,
        product_name: it.p.name,
        unit: unitOf(it.p),
        quantity: it.qty,
        validated: !!dispatches[i].validated,
        validated_by: s.validated_by || "",
        validated_date: dispatches[i].validated_date || "",
      });
    }),
  );
  await base44.entities.DispatchItem.bulkCreate(dispatchItems);

  // --- clients ---
  const clients = await base44.entities.Client.bulkCreate([
    {
      name: "Addis Mini Mart",
      phone: "+251772100001",
      type: "shop",
      credit_limit: 500000,
      balance: 180000,
      registered_by_id: (pickUser(agents, 0) || {}).id || "",
    },
    {
      name: "Merkato Supermarket",
      phone: "+251772100002",
      type: "supermarket",
      credit_limit: 1000000,
      balance: 420000,
      registered_by_id: (pickUser(agents, 0) || {}).id || "",
    },
    {
      name: "Dawit Tadesse",
      phone: "+251772100003",
      type: "individual",
      credit_limit: 100000,
      balance: 35000,
      registered_by_id: (pickUser(agents, 1) || {}).id || "",
    },
    {
      name: "Bole Trading Store",
      phone: "+251772100004",
      type: "shop",
      credit_limit: 300000,
      balance: 95000,
      registered_by_id: (pickUser(agents, 1) || {}).id || "",
    },
    {
      name: "Liya Alemayehu",
      phone: "+251772100005",
      type: "individual",
      credit_limit: 80000,
      balance: 12000,
      registered_by_id: (pickUser(agents, 2) || {}).id || "",
    },
  ]);
  const C = (i) => clients[i];

  // --- goods receipts (with evidence + transfer reference) ---
  const gr = await base44.entities.GoodsReceipt.bulkCreate([
    {
      supplier_id: suppliers[0].id,
      supplier_name: suppliers[0].name,
      product_id: P(0).id,
      product_name: P(0).name,
      quantity: 200,
      unit_cost: 9000,
      cash_amount: 1200000,
      credit_amount: 600000,
      transfer_amount: 0,
      evidence_url:
        "https://media.base44.com/images/public/6a914d3f9779f9760f9354d5/59798e00a_generated_image.png",
      date: D(20),
    },
    {
      supplier_id: suppliers[0].id,
      supplier_name: suppliers[0].name,
      product_id: P(1).id,
      product_name: P(1).name,
      quantity: 150,
      unit_cost: 6000,
      cash_amount: 0,
      credit_amount: 0,
      transfer_amount: 900000,
      transfer_reference: "TXN-GR-8821",
      evidence_url:
        "https://media.base44.com/images/public/6a914d3f9779f9760f9354d5/a8143692a_generated_image.png",
      date: D(18),
    },
    {
      supplier_id: suppliers[0].id,
      supplier_name: suppliers[0].name,
      product_id: P(2).id,
      product_name: P(2).name,
      quantity: 300,
      unit_cost: 3500,
      cash_amount: 700000,
      credit_amount: 350000,
      transfer_amount: 0,
      evidence_url:
        "https://media.base44.com/images/public/6a914d3f9779f9760f9354d5/62c6780e0_generated_image.png",
      date: D(15),
    },
    {
      supplier_id: suppliers[0].id,
      supplier_name: suppliers[0].name,
      product_id: P(4).id,
      product_name: P(4).name,
      quantity: 120,
      unit_cost: 10000,
      cash_amount: 0,
      credit_amount: 0,
      transfer_amount: 1200000,
      transfer_reference: "TXN-GR-9032",
      evidence_url:
        "https://media.base44.com/images/public/6a914d3f9779f9760f9354d5/a52bd0c20_generated_image.png",
      date: D(10),
    },
  ]);

  await base44.entities.GoodsReceiptItem.bulkCreate([
    {
      goods_receipt_id: gr[0].id,
      product_id: P(0).id,
      product_name: P(0).name,
      quantity: 200,
      unit_cost: 9000,
      line_total: 200 * 9000,
    },
    {
      goods_receipt_id: gr[1].id,
      product_id: P(1).id,
      product_name: P(1).name,
      quantity: 150,
      unit_cost: 6000,
      line_total: 150 * 6000,
    },
    {
      goods_receipt_id: gr[2].id,
      product_id: P(2).id,
      product_name: P(2).name,
      quantity: 300,
      unit_cost: 3500,
      line_total: 300 * 3500,
    },
    {
      goods_receipt_id: gr[3].id,
      product_id: P(4).id,
      product_name: P(4).name,
      quantity: 120,
      unit_cost: 10000,
      line_total: 120 * 10000,
    },
  ]);

  // --- supplier payments (with proof + reference) ---
  await base44.entities.SupplierPayment.bulkCreate([
    {
      supplier_id: suppliers[0].id,
      supplier_name: suppliers[0].name,
      amount: 400000,
      method: "cash",
      note: "Partial settlement",
      date: D(14),
    },
    {
      supplier_id: suppliers[0].id,
      supplier_name: suppliers[0].name,
      amount: 600000,
      method: "transfer",
      reference_number: "TXN-SP-4471",
      proof_url:
        "https://media.base44.com/images/public/6a914d3f9779f9760f9354d5/a8143692a_generated_image.png",
      note: "Bank transfer",
      date: D(9),
    },
    {
      supplier_id: suppliers[0].id,
      supplier_name: suppliers[0].name,
      amount: 250000,
      method: "transfer",
      reference_number: "TXN-SP-4490",
      proof_url:
        "https://media.base44.com/images/public/6a914d3f9779f9760f9354d5/62c6780e0_generated_image.png",
      date: D(5),
    },
  ]);

  // --- stock adjustment history (varied reasons per product) ---
  const adjBase = [
    {
      product_id: P(0).id,
      product_name: P(0).name,
      quantity_change: 200,
      reason: "restock",
      source: suppliers[0].name,
      reference: "GR-001",
      date: D(20),
      created_by_name: uname(pickUser(admins, 0)),
    },
    {
      product_id: P(0).id,
      product_name: P(0).name,
      quantity_change: -50,
      reason: "sale",
      source: "Sales",
      reference: "SAL-0001",
      date: D(12),
      created_by_name: uname(pickUser(agents, 0)),
    },
    {
      product_id: P(0).id,
      product_name: P(0).name,
      quantity_change: -8,
      reason: "damage",
      source: "Store",
      reference: "Damaged in transit",
      date: D(6),
      created_by_name: uname(pickUser(managers, 0)),
    },
    {
      product_id: P(0).id,
      product_name: P(0).name,
      quantity_change: 10,
      reason: "correction",
      source: "Stock count",
      reference: "Audit fix",
      date: D(3),
      created_by_name: uname(pickUser(admins, 0)),
    },
    {
      product_id: P(1).id,
      product_name: P(1).name,
      quantity_change: 150,
      reason: "restock",
      source: suppliers[0].name,
      reference: "GR-002",
      date: D(18),
      created_by_name: uname(pickUser(admins, 0)),
    },
    {
      product_id: P(1).id,
      product_name: P(1).name,
      quantity_change: -30,
      reason: "transfer_out",
      source: "To agent",
      reference: "STF-0001",
      date: D(8),
      created_by_name: uname(pickUser(managers, 0)),
    },
    {
      product_id: P(2).id,
      product_name: P(2).name,
      quantity_change: 300,
      reason: "restock",
      source: suppliers[0].name,
      reference: "GR-003",
      date: D(15),
      created_by_name: uname(pickUser(admins, 0)),
    },
    {
      product_id: P(2).id,
      product_name: P(2).name,
      quantity_change: -40,
      reason: "sale",
      source: "Sales",
      reference: "SAL-0003",
      date: D(7),
      created_by_name: uname(pickUser(agents, 1)),
    },
    {
      product_id: P(3).id,
      product_name: P(3).name,
      quantity_change: 250,
      reason: "restock",
      source: suppliers[0].name,
      reference: "GR-004",
      date: D(11),
      created_by_name: uname(pickUser(admins, 0)),
    },
    {
      product_id: P(3).id,
      product_name: P(3).name,
      quantity_change: -15,
      reason: "damage",
      source: "Store",
      reference: "Torn bags",
      date: D(4),
      created_by_name: uname(pickUser(managers, 0)),
    },
    {
      product_id: P(4).id,
      product_name: P(4).name,
      quantity_change: 120,
      reason: "transfer_in",
      source: suppliers[0].name,
      reference: "GR-005",
      date: D(10),
      created_by_name: uname(pickUser(admins, 0)),
    },
    {
      product_id: P(5).id,
      product_name: P(5).name,
      quantity_change: 200,
      reason: "restock",
      source: suppliers[0].name,
      reference: "GR-006",
      date: D(9),
      created_by_name: uname(pickUser(admins, 0)),
    },
    {
      product_id: P(5).id,
      product_name: P(5).name,
      quantity_change: -25,
      reason: "sale",
      source: "Sales",
      reference: "SAL-0005",
      date: D(2),
      created_by_name: uname(pickUser(agents, 2)),
    },
  ];
  await base44.entities.StockAdjustment.bulkCreate(adjBase);

  // --- supplier payable adjustment history (mirrors supplier payable story) ---
  const payableAdjBase = [
    {
      supplier_id: suppliers[0].id,
      supplier_name: suppliers[0].name,
      amount_change: 450000,
      reason: "opening_balance",
      reference: "Opening balance",
      date: D(22),
      created_by_name: uname(pickUser(admins, 0)),
    },
    {
      supplier_id: suppliers[0].id,
      supplier_name: suppliers[0].name,
      amount_change: 950000,
      reason: "purchase",
      reference: "Goods receipts credit",
      date: D(18),
      created_by_name: uname(pickUser(admins, 0)),
    },
    {
      supplier_id: suppliers[0].id,
      supplier_name: suppliers[0].name,
      amount_change: -400000,
      reason: "payment",
      reference: "SP-001",
      date: D(14),
      created_by_name: uname(pickUser(admins, 0)),
    },
    {
      supplier_id: suppliers[0].id,
      supplier_name: suppliers[0].name,
      amount_change: -600000,
      reason: "payment",
      reference: "SP-002 (TXN-SP-4471)",
      date: D(9),
      created_by_name: uname(pickUser(admins, 0)),
    },
    {
      supplier_id: suppliers[0].id,
      supplier_name: suppliers[0].name,
      amount_change: -250000,
      reason: "payment",
      reference: "SP-003 (TXN-SP-4490)",
      date: D(5),
      created_by_name: uname(pickUser(admins, 0)),
    },
  ];
  await base44.entities.SupplierPayableAdjustment.bulkCreate(payableAdjBase);

  // --- sales (with unique codes) ---
  const salesData = [
    {
      code: "SAL-0001",
      seller: pickUser(agents, 0),
      client: C(0),
      items: [{ p: P(0), qty: 10, price: 12000 }],
      cash: 60000,
      credit: 60000,
      transfer: 0,
      conf: "confirmed",
      tStatus: "none",
      date: D(12),
    },
    {
      code: "SAL-0002",
      seller: pickUser(agents, 1),
      client: C(1),
      items: [
        { p: P(1), qty: 8, price: 8000 },
        { p: P(2), qty: 5, price: 5000 },
      ],
      cash: 0,
      credit: 0,
      transfer: 89000,
      conf: "confirmed",
      tStatus: "confirmed",
      tProof:
        "https://media.base44.com/images/public/6a914d3f9779f9760f9354d5/a8143692a_generated_image.png",
      date: D(10),
    },
    {
      code: "SAL-0003",
      seller: pickUser(agents, 1),
      client: C(3),
      items: [{ p: P(2), qty: 20, price: 5000 }],
      cash: 50000,
      credit: 50000,
      transfer: 0,
      conf: "pending",
      tStatus: "none",
      date: D(7),
    },
    {
      code: "SAL-0004",
      seller: pickUser(agents, 0),
      client: C(2),
      items: [{ p: P(3), qty: 4, price: 6000 }],
      cash: 0,
      credit: 24000,
      transfer: 0,
      conf: "confirmed",
      tStatus: "none",
      date: D(6),
    },
    {
      code: "SAL-0005",
      seller: pickUser(agents, 2),
      client: C(4),
      items: [{ p: P(5), qty: 6, price: 9000 }],
      cash: 0,
      credit: 0,
      transfer: 54000,
      conf: "pending",
      tStatus: "pending",
      tProof:
        "https://media.base44.com/images/public/6a914d3f9779f9760f9354d5/91f0870f0_generated_image.png",
      date: D(2),
    },
    {
      code: "SAL-0006",
      seller: pickUser(agents, 0),
      client: C(1),
      items: [
        { p: P(0), qty: 12, price: 12000 },
        { p: P(4), qty: 3, price: 15000 },
      ],
      cash: 100000,
      credit: 51000,
      transfer: 0,
      conf: "confirmed",
      tStatus: "none",
      date: D(1),
    },
    {
      code: "SAL-0007",
      seller: pickUser(agents, 1),
      client: C(0),
      items: [{ p: P(1), qty: 10, price: 8000 }],
      cash: 0,
      credit: 0,
      transfer: 80000,
      conf: "confirmed",
      tStatus: "confirmed",
      tProof:
        "https://media.base44.com/images/public/6a914d3f9779f9760f9354d5/a8143692a_generated_image.png",
      date: D(0),
    },
    {
      code: "SAL-0008",
      seller: pickUser(agents, 2),
      client: C(3),
      items: [
        { p: P(3), qty: 8, price: 6000 },
        { p: P(5), qty: 2, price: 9000 },
      ],
      cash: 30000,
      credit: 36000,
      transfer: 0,
      conf: "pending",
      tStatus: "none",
      date: D(0),
    },
  ];
  const salesRecords = salesData.map((s, i) => {
    const total = s.items.reduce((a, it) => a + it.qty * it.price, 0);
    const summary = s.items.map((it) => `${it.p.name} x${it.qty}`).join(", ");
    return {
      code: s.code,
      dispatch_id:
        [DCH(0).id, DCH(1).id, DCH(3).id, "", "", "", DCH(1).id, ""][i] || "",
      dispatch_code:
        [DCH(0).code, DCH(1).code, DCH(3).code, "", "", "", DCH(1).code, ""][
          i
        ] || "",
      seller_id: (s.seller || {}).id || "",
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
      client_approved: s.conf === "confirmed",
      client_approved_by: s.conf === "confirmed" ? uname(s.seller) : "",
      client_approved_date: s.conf === "confirmed" ? s.date : "",
      date: s.date,
    };
  });
  const createdSales = await base44.entities.Sale.bulkCreate(salesRecords);

  // --- sale items (multi-product) ---
  const saleItems = [];
  salesData.forEach((s, i) => {
    s.items.forEach((it) => {
      saleItems.push({
        sale_id: createdSales[i].id,
        product_id: it.p.id,
        product_name: it.p.name,
        quantity: it.qty,
        unit_price: it.price,
        line_total: it.qty * it.price,
      });
    });
  });
  await base44.entities.SaleItem.bulkCreate(saleItems);

  // --- stock transfers (incl. transfer method with proof + reference) ---
  await base44.entities.StockTransfer.bulkCreate([
    {
      from_name: uname(pickUser(admins, 0)),
      from_type: "admin",
      to_name: uname(pickUser(managers, 0)),
      to_type: "sales_manager",
      product_id: P(0).id,
      product_name: P(0).name,
      quantity: 80,
      payment_method: "cash",
      cash_amount: 960000,
      credit_amount: 0,
      date: D(16),
    },
    {
      from_name: uname(pickUser(managers, 0)),
      from_type: "sales_manager",
      to_name: uname(pickUser(agents, 0)),
      to_type: "sales_agent",
      product_id: P(1).id,
      product_name: P(1).name,
      quantity: 40,
      payment_method: "credit",
      cash_amount: 0,
      credit_amount: 320000,
      date: D(8),
    },
    {
      from_name: uname(pickUser(admins, 0)),
      from_type: "admin",
      to_name: uname(pickUser(agents, 1)),
      to_type: "sales_agent",
      product_id: P(4).id,
      product_name: P(4).name,
      quantity: 30,
      payment_method: "transfer",
      cash_amount: 0,
      credit_amount: 0,
      transfer_reference: "TXN-ST-7781",
      proof_url:
        "https://media.base44.com/images/public/6a914d3f9779f9760f9354d5/a52bd0c20_generated_image.png",
      date: D(5),
    },
    {
      from_name: uname(pickUser(managers, 0)),
      from_type: "sales_manager",
      to_name: uname(pickUser(agents, 2)),
      to_type: "sales_agent",
      product_id: P(5).id,
      product_name: P(5).name,
      quantity: 25,
      payment_method: "split",
      cash_amount: 120000,
      credit_amount: 105000,
      date: D(3),
    },
  ]);

  // --- group movements (linked to group dispatch DCH-0003) ---
  await base44.entities.GroupTransfer.bulkCreate([
    {
      dispatch_id: DCH(2).id,
      dispatch_code: DCH(2).code,
      manager_id: (pickUser(admins, 0) || {}).id || "",
      manager_name: uname(pickUser(admins, 0)),
      product_id: P(4).id,
      product_name: P(4).name,
      quantity: 100,
      agent_ids: grpAgentIds,
      agent_names: grpAgentNames,
      note: "Group water campaign (from dispatch DCH-0003)",
      date: D(10),
    },
    {
      dispatch_id: "",
      manager_id: (pickUser(managers, 0) || {}).id || "",
      manager_name: uname(pickUser(managers, 0)),
      product_id: P(0).id,
      product_name: P(0).name,
      quantity: 100,
      agent_ids: grpAgentIds,
      agent_names: grpAgentNames,
      note: "Northern zone team — rice campaign",
      date: D(6),
    },
  ]);

  // --- returns (with from/to users + types) ---
  await base44.entities.Return.bulkCreate([
    {
      dispatch_id: DCH(0).id,
      dispatch_code: DCH(0).code,
      from_user_id: (pickUser(agents, 0) || {}).id || "",
      from_name: uname(pickUser(agents, 0)),
      from_type: "sales_agent",
      to_user_id: (pickUser(admins, 0) || {}).id || "",
      to_name: uname(pickUser(admins, 0)),
      to_type: "admin",
      product_id: P(0).id,
      product_name: P(0).name,
      quantity: 5,
      reason: "Expired stock returned by client",
      date: D(4),
    },
    {
      dispatch_id: DCH(3).id,
      dispatch_code: DCH(3).code,
      from_user_id: (pickUser(agents, 1) || {}).id || "",
      from_name: uname(pickUser(agents, 1)),
      from_type: "sales_agent",
      to_user_id: (pickUser(managers, 0) || {}).id || "",
      to_name: uname(pickUser(managers, 0)),
      to_type: "sales_manager",
      product_id: P(2).id,
      product_name: P(2).name,
      quantity: 8,
      reason: "Damaged packaging",
      date: D(2),
    },
    {
      from_user_id: (pickUser(agents, 2) || {}).id || "",
      from_name: uname(pickUser(agents, 2)),
      from_type: "sales_agent",
      to_user_id: (pickUser(admins, 0) || {}).id || "",
      to_name: uname(pickUser(admins, 0)),
      to_type: "admin",
      product_id: P(5).id,
      product_name: P(5).name,
      quantity: 3,
      reason: "Client cancelled order",
      date: D(0),
    },
  ]);

  // --- client payments (with proof) ---
  await base44.entities.ClientPayment.bulkCreate([
    {
      client_id: C(0).id,
      client_name: C(0).name,
      amount: 100000,
      method: "cash",
      status: "confirmed",
      dispatch_id: DCH(0).id,
      dispatch_code: DCH(0).code,
      date: D(11),
    },
    {
      client_id: C(1).id,
      client_name: C(1).name,
      amount: 200000,
      method: "transfer",
      proof_url:
        "https://media.base44.com/images/public/6a914d3f9779f9760f9354d5/a8143692a_generated_image.png",
      status: "confirmed",
      dispatch_id: DCH(1).id,
      dispatch_code: DCH(1).code,
      date: D(6),
    },
    {
      client_id: C(3).id,
      client_name: C(3).name,
      amount: 50000,
      method: "transfer",
      proof_url:
        "https://media.base44.com/images/public/6a914d3f9779f9760f9354d5/62c6780e0_generated_image.png",
      status: "pending",
      dispatch_id: DCH(3).id,
      dispatch_code: DCH(3).code,
      date: D(1),
    },
    {
      client_id: C(2).id,
      client_name: C(2).name,
      amount: 20000,
      method: "cash",
      status: "confirmed",
      dispatch_id: DCH(2).id,
      dispatch_code: DCH(2).code,
      date: D(0),
    },
  ]);

  // --- disputes (with unique codes, linked to sales) ---
  await base44.entities.Dispute.bulkCreate([
    {
      code: "DSP-0001",
      dispatch_id: DCH(2).id,
      dispatch_code: DCH(2).code,
      sale_id: createdSales[2].id,
      client_id: C(3).id,
      client_name: C(3).name,
      reason: "Short delivery — 2 units missing",
      status: "open",
      date: D(5),
    },
    {
      code: "DSP-0002",
      dispatch_id: DCH(0).id,
      dispatch_code: DCH(0).code,
      sale_id: createdSales[4].id,
      client_id: C(4).id,
      client_name: C(4).name,
      reason: "Transfer proof not accepted by client",
      status: "open",
      date: D(1),
    },
    {
      code: "DSP-0003",
      sale_id: createdSales[0].id,
      client_id: C(0).id,
      client_name: C(0).name,
      reason: "Pricing discrepancy on invoice",
      status: "resolved",
      resolution: "Corrected invoice and credited 5,000",
      date: D(8),
    },
  ]);

  // --- daily reports ---
  await base44.entities.DailyReport.bulkCreate([
    {
      agent_id: (pickUser(agents, 0) || {}).id || "",
      agent_name: uname(pickUser(agents, 0)),
      report_date: D(1),
      summary:
        "Covered Addis Mini Mart and Merkato Supermarket. Rice and water moving fast.",
      sales_count: 2,
      total_cash: 100000,
      total_credit: 51000,
      total_transfer: 0,
      status: "approved",
      dispatch_id: DCH(0).id,
      dispatch_code: DCH(0).code,
      manager_name: uname(pickUser(managers, 0)),
      approved_date: D(1),
    },
    {
      agent_id: (pickUser(agents, 1) || {}).id || "",
      agent_name: uname(pickUser(agents, 1)),
      report_date: D(0),
      summary: "Oil transfer sale confirmed; sugar sale pending confirmation.",
      sales_count: 2,
      total_cash: 0,
      total_credit: 0,
      total_transfer: P(1).selling_price * 8 + P(2).selling_price * 5,
      status: "submitted",
      dispatch_id: DCH(1).id,
      dispatch_code: DCH(1).code,
    },
    {
      agent_id: (pickUser(agents, 2) || {}).id || "",
      agent_name: uname(pickUser(agents, 2)),
      report_date: D(0),
      summary: "Soap pack sale via transfer; flour combo pending.",
      sales_count: 2,
      total_cash: 30000,
      total_credit: 36000,
      total_transfer: 0,
      status: "forwarded",
      dispatch_id: DCH(2).id,
      dispatch_code: DCH(2).code,
      manager_name: uname(pickUser(managers, 0)),
    },
  ]);

  // --- notifications (in-app alerts for store managers) ---
  const notifyName = storePick ? uname(storePick) : uname(pickUser(admins, 0));
  const notifyId = storePick ? (storePick || {}).id : (pickUser(admins, 0) || {}).id;
  await base44.entities.Notification.bulkCreate([
    {
      type: "dispatch_missing",
      title: "Unaccounted stock — DCH-0003",
      message: `Dispatch DCH-0003: 100 ${P(4).name} unaccounted (dispatched 100, sold 0, returned 0).`,
      user_id: notifyId,
      user_name: notifyName,
      dispatch_id: DCH(2).id,
      dispatch_code: DCH(2).code,
      is_read: false,
      date: D(6),
    },
    {
      type: "return_recorded",
      title: "Return on DCH-0001",
      message: `Return of 5 ${P(0).name} recorded on DCH-0001 — pending validation.`,
      user_id: notifyId,
      user_name: notifyName,
      dispatch_id: DCH(0).id,
      dispatch_code: DCH(0).code,
      is_read: false,
      date: D(4),
    },
    {
      type: "dispatch_validated",
      title: "DCH-0004 validated",
      message: `Dispatch DCH-0004 fully validated by ${notifyName}.`,
      user_id: notifyId,
      user_name: notifyName,
      dispatch_id: DCH(3).id,
      dispatch_code: DCH(3).code,
      is_read: true,
      date: D(7),
    },
  ]);

  return {
    suppliers: suppliers.length,
    products: products.length,
    clients: clients.length,
    distributors: distributors.length,
    sales: createdSales.length,
    saleItems: saleItems.length,
    dispatches: dispatches.length,
    users: users.length,
    agents: agents.length,
  };
};
