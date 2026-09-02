// A minimal local, in-memory + localStorage-backed "database" that stands in
// for the Base44 entity backend. Provides list/filter/get/create/update/
// bulkUpdate/delete semantics with generated ids and createdAt/updatedAt.
import { buildSeedData } from "./seedData";

const STORAGE_KEY = "distributor_local_db_v1";
const CREDENTIALS_KEY = "distributor_credentials_v1";
const VERSION = 16;

let db = null;
let idCounters = {};

function generateId() {
  return (
    "id_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8)
  );
}

function isNode() {
  return typeof window === "undefined";
}

function storage() {
  return isNode() ? null : window.localStorage;
}

function load() {
  if (db) return db;
  const s = storage();
  if (s) {
    try {
      const raw = s.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.version === VERSION && parsed.db) {
          db = parsed.db;
          idCounters = parsed.idCounters || {};
          return db;
        }
      }
    } catch (e) {
      /* ignore corrupt storage */
    }
  }
  db = buildSeedData();
  idCounters = {};
  persist();
  return db;
}

function persist() {
  const s = storage();
  if (s) {
    try {
      s.setItem(
        STORAGE_KEY,
        JSON.stringify({ version: VERSION, db, idCounters }),
      );
    } catch (e) {
      /* storage may be full; ignore */
    }
  }
}

export function resetDb() {
  db = buildSeedData();
  idCounters = {};
  persist();
}

function matches(record, criteria) {
  return Object.entries(criteria || {}).every(([key, value]) => {
    if (value === undefined || value === null) return true;
    return record[key] === value;
  });
}

function applySort(rows, sortField) {
  if (!sortField) return rows;
  let field = sortField;
  let dir = 1;
  if (field.startsWith("-")) {
    dir = -1;
    field = field.slice(1);
  }
  return rows.slice().sort((a, b) => {
    const av = a[field];
    const bv = b[field];
    if (av === bv) return 0;
    if (av === undefined || av === null) return 1;
    if (bv === undefined || bv === null) return -1;
    if (typeof av === "number" && typeof bv === "number") {
      return (av - bv) * dir;
    }
    return String(av).localeCompare(String(bv)) * dir;
  });
}

function entityExists(name) {
  load();
  if (!(name in db)) {
    throw new Error(`Unknown entity: ${name}`);
  }
}

function getCredentials() {
  const s = storage();
  if (!s) return {};
  try {
    const raw = s.getItem(CREDENTIALS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

function setCredentials(map) {
  const s = storage();
  if (s) {
    try {
      s.setItem(CREDENTIALS_KEY, JSON.stringify(map || {}));
    } catch (e) {
      /* ignore */
    }
  }
}

export const localStore = {
  list(entityName, sortField, limit) {
    load();
    entityExists(entityName);
    let rows = applySort(db[entityName], sortField);
    if (limit && limit > 0) rows = rows.slice(0, limit);
    return rows.map((r) => ({ ...r }));
  },

  filter(entityName, criteria, sortField, limit) {
    load();
    entityExists(entityName);
    let rows = db[entityName].filter((r) => matches(r, criteria || {}));
    rows = applySort(rows, sortField);
    if (limit && limit > 0) rows = rows.slice(0, limit);
    return rows.map((r) => ({ ...r }));
  },

  get(entityName, id) {
    load();
    entityExists(entityName);
    const row = db[entityName].find((r) => r.id === id);
    if (!row) return null;
    return { ...row };
  },

  create(entityName, data) {
    load();
    entityExists(entityName);
    const now = new Date().toISOString();
    const record = {
      id: generateId(),
      created_date: now,
      updated_date: now,
      ...data,
    };
    db[entityName] = db[entityName] || [];
    db[entityName].push(record);
    persist();
    return { ...record };
  },

  bulkCreate(entityName, rows) {
    load();
    entityExists(entityName);
    const yes = Array.isArray(rows) ? rows : [];
    const created = yes.map((data) => this.create(entityName, data));
    persist();
    return created;
  },

  update(entityName, id, data) {
    load();
    entityExists(entityName);
    const idx = db[entityName].findIndex((r) => r.id === id);
    if (idx === -1) throw new Error(`Record not found (${entityName}: ${id})`);
    db[entityName][idx] = {
      ...db[entityName][idx],
      ...data,
      id,
      updated_date: new Date().toISOString(),
    };
    persist();
    return { ...db[entityName][idx] };
  },

  bulkUpdate(entityName, records) {
    load();
    entityExists(entityName);
    const updates = Array.isArray(records) ? records : [];
    const updated = updates
      .map((patch) => {
        if (!patch || !patch.id) return null;
        return this.update(entityName, patch.id, patch);
      })
      .filter(Boolean);
    persist();
    return updated;
  },

  delete(entityName, id) {
    load();
    entityExists(entityName);
    db[entityName] = (db[entityName] || []).filter((r) => r.id !== id);
    persist();
    return true;
  },

  setUserPassword(phone, password) {
    const map = getCredentials();
    map[phone] = password;
    setCredentials(map);
  },

  getUserPassword(phone) {
    return getCredentials()[phone];
  },
};
