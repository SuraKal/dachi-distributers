import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { BellRing, CheckCheck } from "lucide-react";
import BackButton from "@/components/BackButton";

export default function Notifications() {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    const all = await base44.entities.Notification.filter({
      user_id: user.id,
    }).catch(() => []);
    setRows(
      all.sort((a, b) => (b.date || "").localeCompare(a.date || "")),
    );
    setLoading(false);
  };
  useEffect(() => {
    load();
  }, []);

  const markRead = async (r) => {
    if (!r.is_read) {
      await base44.entities.Notification.update(r.id, { is_read: true });
    }
    if (r.dispatch_id) navigate(`/dispatch/${r.dispatch_id}`);
  };

  const markAll = async () => {
    for (const r of rows.filter((x) => !x.is_read)) {
      await base44.entities.Notification.update(r.id, { is_read: true });
    }
    await load();
  };

  const unread = rows.filter((x) => !x.is_read).length;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <div className="flex items-center gap-3">
          <BackButton />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Notifications
            </h1>
            <p className="text-sm text-muted-foreground">
              In-app alerts about products being dispatched, returned and
              validated. Anything unaccounted for on a dispatch is flagged
              here automatically.
            </p>
          </div>
        </div>
        {unread > 0 && (
          <Button size="sm" variant="outline" onClick={markAll} className="gap-2">
            <CheckCheck className="h-4 w-4" /> Mark all read ({unread})
          </Button>
        )}
      </div>

      {loading ? (
        <div className="rounded-xl border bg-card p-10 text-center text-muted-foreground">
          Loading…
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-xl border bg-card p-10 text-center text-muted-foreground">
          No notifications yet.
        </div>
      ) : (
        <div className="grid gap-3">
          {rows.map((r) => (
            <button
              key={r.id}
              onClick={() => markRead(r)}
              className={`rounded-xl border bg-card p-4 text-left transition-colors hover:border-primary/40 ${
                r.is_read ? "" : "border-amber-300"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">
                  {r.is_read ? null : (
                    <BellRing className="mr-1 inline h-3.5 w-3.5 text-amber-500" />
                  )}
                  {r.title || "Notification"}
                </p>
                <span className="text-xs text-muted-foreground">{r.date}</span>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{r.message}</p>
              {r.dispatch_code && (
                <p className="mt-2 text-xs font-medium text-primary">
                  {r.dispatch_code}
                  {r.is_read ? "" : " · unread — click to open"}
                </p>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}