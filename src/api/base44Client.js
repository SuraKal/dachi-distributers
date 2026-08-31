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

function getUserByEmail(email) {
  return (
    localStore
      .list("User")
      .find((u) => String(u.email || "").toLowerCase() === String(email || "").toLowerCase()) || null
  );
}

function getUserByEmailIncludeInvited(email) {
  const found = getUserByEmail(email);
  if (found) return found;
  return localStore
    .list("User")
    .find((u) => u.invited_email === String(email || "").toLowerCase()) || null;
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
  const fresh = getEmailRecord(session.user);
  if (fresh) return fresh;
  return session.user;
};

function getEmailRecord(user) {
  if (!user || !user.email) return user;
  const byEmail = getUserByEmail(user.email);
  if (byEmail) return byEmail;
  const invited = localStore
    .list("User")
    .find((u) => u.invited_email === String(user.email).toLowerCase());
  return invited || user;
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
    return getEmailRecord(session.user);
  },

  loginViaEmailPassword: async (email, password) => {
    const user = getUserByEmailIncludeInvited(email);
    if (!user) throwError("Invalid email or password", 401);
    const expected =
      SEED_CREDENTIALS[String(user.email || "").toLowerCase()] || "password123";
    if (String(password) !== String(expected)) {
      throwError("Invalid email or password", 401);
    }
    persistSession(user);
    return getEmailRecord(user);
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

  register: async ({ email, password }) => {
    if (!email || !password) throwError("Email and password are required");
    return { email, pending: true };
  },

  verifyOtp: async ({ email, otpCode }) => {
    if (!otpCode || String(otpCode).length === 0) {
      throwError("Invalid verification code", 400);
    }
    // Accept any 6-digit code in the local mock.
    const user = {
      id: "new_" + Date.now().toString(36),
      email,
      full_name: email ? email.split("@")[0] : "User",
      role: "sales_agent",
    };
    persistSession(user);
    return { access_token: readSession().token };
  },

  resendOtp: async (email) => ({}),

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

  resetPasswordRequest: async (email) => ({ sent: true }),

  resetPassword: async ({ resetToken, newPassword }) => {
    if (!newPassword) throwError("New password is required");
    return { success: true };
  },
};

// ---------------- users ----------------
const users = {
  inviteUser: async (email, role) => {
    const normalized = String(email || "").trim().toLowerCase();
    if (!normalized) throwError("Email is required");
    const existing = getUserByEmailIncludeInvited(email);
    if (existing) {
      throwError("User already exists");
    }
    localStore.create("User", {
      invited_email: normalized,
      email: normalized,
      full_name: normalized.split("@")[0],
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
  "SupplierPayment",
  "ClientPayment",
  "StockAdjustment",
  "Sale",
  "SaleItem",
  "StockTransfer",
  "GroupTransfer",
  "Dispatch",
  "Return",
  "Dispute",
  "DailyReport",
];

const entities = {};
knownEntities.forEach((name) => {
  entities[name] = {
    list: (sortField, limit) => localStore.list(name, sortField, limit),
    filter: (criteria, sortField, limit) =>
      localStore.filter(name, criteria, sortField, limit),
    get: (id) => localStore.get(name, id),
    create: (data) => localStore.create(name, data),
    bulkCreate: (rows) => localStore.bulkCreate(name, rows),
    update: (id, data) => localStore.update(name, id, data),
    bulkUpdate: (records) => localStore.bulkUpdate(name, records),
    delete: (id) => localStore.delete(name, id),
    deleteMany: () => {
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
