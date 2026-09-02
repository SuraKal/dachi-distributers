import { base44 } from "@/api/base44Client";

const today = () => new Date().toISOString().slice(0, 10);

// Creates an in-app Notification for every store manager so they are alerted
// about validation-related events on a dispatch (missing/unaccounted products,
// returns waiting to be checked, dispatch closed, etc.).
export async function notifyStoreManagers(
  users,
  { type = "system", title, message, dispatch_id = "", dispatch_code = "" },
) {
  const recipients = (users || []).filter((u) => u.role === "store_manager");
  for (const u of recipients) {
    await base44.entities.Notification.create({
      type,
      title: title || "",
      message,
      user_id: u.id,
      user_name: u.full_name || u.phone || "",
      dispatch_id,
      dispatch_code,
      is_read: false,
      date: today(),
    });
  }
  return recipients.length;
}