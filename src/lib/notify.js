import { base44 } from "@/api/base44Client";

const today = () => new Date().toISOString().slice(0, 10);

async function notifyUsers(users, roles, payload) {
  const recipients = (users || []).filter((u) => roles.includes(u.role));
  for (const u of recipients) {
    await base44.entities.Notification.create({
      type: payload.type,
      title: payload.title || "",
      message: payload.message,
      user_id: u.id,
      user_name: u.full_name || u.phone || "",
      dispatch_id: payload.dispatch_id || "",
      dispatch_code: payload.dispatch_code || "",
      is_read: false,
      date: today(),
    });
  }
  return recipients.length;
}

// Creates an in-app Notification for every store manager so they are alerted
// about validation-related events on a dispatch (missing/unaccounted products,
// returns waiting to be checked, dispatch closed, etc.).
export async function notifyStoreManagers(
  users,
  { type = "system", title, message, dispatch_id = "", dispatch_code = "" },
) {
  return notifyUsers(users, ["store_manager"], {
    type,
    title,
    message,
    dispatch_id,
    dispatch_code,
  });
}

// Creates an in-app Notification for admins/owners (used when a dispatch is
// closed and a final summary report is sent to management).
export async function notifyAdmins(
  users,
  { type = "system", title, message, dispatch_id = "", dispatch_code = "" },
) {
  return notifyUsers(users, ["admin", "owner"], {
    type,
    title,
    message,
    dispatch_id,
    dispatch_code,
  });
}

// Creates an in-app Notification for a single user (e.g. the returner when
// their return is approved or rejected by the store manager).
export async function notifyUser(
  userId,
  { type = "system", title, message, user_name = "", dispatch_id = "", dispatch_code = "" },
) {
  if (!userId) return 0;
  await base44.entities.Notification.create({
    type,
    title: title || "",
    message,
    user_id: userId,
    user_name,
    dispatch_id,
    dispatch_code,
    is_read: false,
    date: today(),
  });
  return 1;
}

export default { notifyUser, notifyStoreManagers, notifyAdmins };