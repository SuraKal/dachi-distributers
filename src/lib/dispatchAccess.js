// A sales manager / sales agent may only see or pick a dispatch they are part
// of. Admins, owners and store managers can access every dispatch.
export function canAccessDispatch(d, user) {
  if (!d || !user) return false;
  const role = user.role;
  if (["admin", "owner", "store_manager"].includes(role)) return true;
  if (role === "sales_manager") return d.manager_id === user.id;
  if (role === "sales_agent")
    return (d.agent_ids || "").split(",").includes(user.id);
  return false;
}

// Same as above but keeps only open (non-closed) dispatches the user belongs to.
export function accessibleDispatches(dispatches, user, { includeClosed = false } = {}) {
  return (dispatches || []).filter(
    (d) => (!d.is_closed || includeClosed) && canAccessDispatch(d, user),
  );
}