// Local mock client that replaces the Base44 SDK. Exposes the same surface the
// app used from @base44/sdk (base44.entities.*, base44.auth.*,
// base44.users.inviteUser, base44.integrations.Core.UploadFile) but backed by
// the local store and a local auth session. No Base44 dependency.
import { localStore, resetDb } from "./localStore";
import { SEED_USERS, SEED_CREDENTIALS } from "./seedData";

const SESSION_KEY = "distributor_local_session";
const TOKEN_KEY = "base44_access_token";

function isNode() {
  return typeof window === "undefined";
}

const sessionStorage = () =>
  isNode() ? { getItem: () => null, setItem: () => {}, removeItem: () => {} } : window.localStorage;

function normalizePhone(phone) {
  return String(phone || "")
    .trim()
    .replace(/[^\d+]/g, "")
    .replace(/^\+/, "");
}

function getUserByPhone(phone) {
  return (
    localStore
      .list("User")
      .find((u) => normalizePhone(u.phone) === normalizePhone(phone)) || null
  );
}

function getUserByPhoneIncludeInvited(phone) {
  const found = getUserByPhone(phone);
  if (found) return found;
  // Invited users are pending; if their phone matches an invited record,
  // treat it as a match so they can complete registration/login.
  return (
    localStore
      .list("User")
      .find((u) => u.invited && normalizePhone(u.phone) === normalizePhone(phone)) ||
    null
  );
}

function persistSession(user) {
  const s = sessionStorage();
  const token = "local_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2);
  s.setItem(SESSION_KEY, JSON.stringify({ user, token }));
  s.setItem(TOKEN_KEY, token);
  return token;
}

function readSession() {
  const s = sessionStorage();
  const raw = s.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function clearSession() {
  const s = sessionStorage();
  s.removeItem(SESSION_KEY);
  s.removeItem(TOKEN_KEY);
  s.removeItem("token");
}

const currentUser = () => {
  const session = readSession();
  if (!session || !session.user) return null;
  // Re-resolve from the User entity so role edits (Users page) are reflected.
  const fresh = getPhoneRecord(session.user);
  if (fresh) return fresh;
  return session.user;
};

function getPhoneRecord(user) {
  if (!user) return user;
  const byPhone = getUserByPhone(user.phone);
  if (byPhone) return byPhone;
  return user;
}

const throwError = (message, status = 400) => {
  /** @type {Error & { status?: number }} */
  const err = new Error(message);
  err.status = status;
  throw err;
};

// ---------------- auth ----------------
const auth = {
  me: async () => {
    const session = readSession();
    if (!session || !session.user) {
      return throwError("Authentication required", 401);
    }
    return getPhoneRecord(session.user);
  },

  loginViaPhonePassword: async (phone, password) => {
    const user = getUserByPhoneIncludeInvited(phone);
    if (!user) throwError("Invalid phone number or password", 401);
    const normalized = normalizePhone(user.phone);
    const stored = localStore.getUserPassword
      ? localStore.getUserPassword(normalized)
      : undefined;
    const expected =
      stored || SEED_CREDENTIALS[normalized] || "password123";
    if (String(password) !== String(expected)) {
      throwError("Invalid phone number or password", 401);
    }
    persistSession(user);
    return getPhoneRecord(user);
  },

  loginWithProvider: async (provider, returnTo) => {
    // Google OAuth is not available in the local mock. Fall back to the first
    // demo account so navigation still works, and let the caller redirect.
    if (provider === "google") {
      const session = readSession();
      return session?.user || null;
    }
    return null;
  },

  register: async ({ phone, email, password }) => {
    if (!phone || !password) throwError("Phone number and password are required");
    return { phone, email, pending: true };
  },

  verifyOtp: async ({ phone, email, otpCode }) => {
    if (!otpCode || String(otpCode).length === 0) {
      throwError("Invalid verification code", 400);
    }
    // Accept any 6-digit code in the local mock.
    const existing = getUserByPhoneIncludeInvited(phone);
    const user = existing
      ? { ...existing, invited: false, email: email || existing.email }
      : {
          id: "new_" + Date.now().toString(36),
          phone: normalizePhone(phone),
          email: email || undefined,
          full_name: "",
          role: "sales_agent",
        };
    persistSession(user);
    return { access_token: readSession().token };
  },

  resendOtp: async (phone) => ({}),

  setToken: (token) => {
    const s = sessionStorage();
    s.setItem(TOKEN_KEY, token);
    // Try to attach a user when a token is supplied and a session exists.
    const session = readSession();
    if (token && session) s.setItem(SESSION_KEY, JSON.stringify(session));
  },

  logout: async (redirectUrl) => {
    clearSession();
    if (redirectUrl && !isNode()) {
      window.location.assign("/login");
    }
    return true;
  },

  redirectToLogin: (currentUrl) => {
    clearSession();
    if (!isNode()) {
      const returnTo = currentUrl || window.location.pathname + window.location.search;
      window.location.href = "/login?returnTo=" + encodeURIComponent(returnTo);
    }
  },

  resetPasswordRequest: async (phone) => ({ sent: true }),

  resetPassword: async ({ resetToken, newPassword }) => {
    if (!newPassword) throwError("New password is required");
    return { success: true };
  },
};

// ---------------- users ----------------
const users = {
  createUser: async (phone, role, password, email, fullName) => {
    const normalizedPhone = normalizePhone(phone);
    if (!normalizedPhone) throwError("Phone number is required");
    if (!password) throwError("Password is required");
    const existing = getUserByPhoneIncludeInvited(normalizedPhone);
    if (existing) {
      throwError("User already exists");
    }
    const user = localStore.create("User", {
      phone: normalizedPhone,
      email: email || undefined,
      full_name: fullName?.trim() || "",
      role: role || "sales_agent",
      invited: false,
      password,
    });
    // Record the password so loginViaPhonePassword can authenticate the user.
    if (localStore.setUserPassword) localStore.setUserPassword(normalizedPhone, password);
    return user;
  },
  inviteUser: async (phone, role, email) => {
    const normalizedPhone = normalizePhone(phone);
    if (!normalizedPhone) throwError("Phone number is required");
    const existing = getUserByPhoneIncludeInvited(normalizedPhone);
    if (existing) {
      throwError("User already exists");
    }
    localStore.create("User", {
      phone: normalizedPhone,
      email: email || undefined,
      full_name: "",
      role: role || "sales_agent",
      invited: true,
    });
    return { invited: true };
  },
};

// ---------------- integrations ----------------
const integrations = {
  Core: {
    UploadFile: async ({ file }) => {
      if (!file) throwError("No file provided");
      if (isNode()) return { file_url: "" };
      // Read the file into a data URL and expose it as the file_url so the
      // stored *_url fields render locally.
      const fileUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Failed to read file"));
        reader.readAsDataURL(file);
      });
      return { file_url: fileUrl };
    },
  },
};

// ---------------- entity accessor ----------------
const knownEntities = [
  "User",
  "Supplier",
  "Product",
  "Client",
  "IndividualDistributor",
  "GoodsReceipt",
  "GoodsReceiptItem",
  "SupplierPayment",
  "SupplierPayableAdjustment",
  "ClientPayment",
  "StockAdjustment",
  "Sale",
  "SaleItem",
  "StockTransfer",
  "GroupTransfer",
  "Dispatch",
  "DispatchItem",
  "Return",
  "Dispute",
  "DailyReport",
  "Notification",
];

const entities = {};
knownEntities.forEach((name) => {
  entities[name] = {
    // Async like the real @base44/sdk so call sites can chain `.catch()` on
    // list/get/filter results (e.g. User.list().catch(...)).
    list: async (sortField, limit) => localStore.list(name, sortField, limit),
    filter: async (criteria, sortField, limit) =>
      localStore.filter(name, criteria, sortField, limit),
    get: async (id) => localStore.get(name, id),
    create: async (data) => localStore.create(name, data),
    bulkCreate: async (rows) => localStore.bulkCreate(name, rows),
    update: async (id, data) => localStore.update(name, id, data),
    bulkUpdate: async (records) => localStore.bulkUpdate(name, records),
    delete: async (id) => localStore.delete(name, id),
    deleteMany: async () => {
      // No-op: used only by the Base44 seeder (not by the app).
      return [];
    },
  };
});

export const base44 = {
  entities,
  auth,
  users,
  integrations,
  // extra helpers used by AuthContext (not part of Base44's surface)
  _local: {
    sessionUser: () => currentUser(),
    isLoggedIn: () => Boolean(readSession()),
    reset: () => {
      clearSession();
      resetDb();
    },
  },
};

export { SEED_USERS };
