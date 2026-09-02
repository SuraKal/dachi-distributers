import React, { useEffect, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useNavigate } from "react-router-dom";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function NotificationsBell({ user }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState([]);
  const ref = useRef(null);
  const navigate = useNavigate();

  const load = async () => {
    const all = await base44.entities.Notification.filter({
      user_id: user.id,
    }).catch(() => []);
    setRows(all.sort((a, b) => (b.date || "").localeCompare(a.date || "")));
  };
  useEffect(() => {
    load();
  }, [user.id]);

  useEffect(() => {
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const unread = rows.filter((x) => !x.is_read).length;

  const markAll = async () => {
    for (const r of rows.filter((x) => !x.is_read)) {
      await base44.entities.Notification.update(r.id, { is_read: true });
    }
    await load();
  };

  const openItem = async (r) => {
    if (!r.is_read) {
      await base44.entities.Notification.update(r.id, { is_read: true });
      await load();
    }
    setOpen(false);
    if (r.dispatch_id) navigate(`/dispatch/${r.dispatch_id}`);
  };

  return (
    <div className="relative" ref={ref}>
      <Button
        variant="ghost"
        size="icon"
        className="relative h-8 w-8"
        title="Notifications"
        onClick={() => {
          if (!open) load();
          setOpen(!open);
        }}
      >
        <Bell className="h-4 w-4" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
            {unread}
          </span>
        )}
      </Button>
      {open && (
        <div className="absolute right-0 top-10 z-50 w-80 rounded-xl border bg-card shadow-lg">
          <div className="flex items-center justify-between border-b px-3 py-2">
            <span className="text-sm font-semibold">Notifications</span>
            {unread > 0 && (
              <button
                className="text-xs text-primary hover:underline"
                onClick={markAll}
              >
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto">
            {rows.length === 0 ? (
              <p className="px-3 py-4 text-sm text-muted-foreground">
                No notifications.
              </p>
            ) : (
              rows.slice(0, 8).map((r) => (
                <button
                  key={r.id}
                  onClick={() => openItem(r)}
                  className={cn(
                    "block w-full border-b px-3 py-2 text-left text-sm hover:bg-accent",
                    r.is_read ? "" : "bg-amber-50",
                  )}
                >
                  <p className="font-medium">{r.title || "Notification"}</p>
                  <p className="text-xs text-muted-foreground">{r.message}</p>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                    {r.date}
                  </p>
                </button>
              ))
            )}
          </div>
          <div className="border-t p-1">
            <button
              className="w-full rounded-md px-3 py-2 text-center text-xs text-primary hover:bg-accent"
              onClick={() => {
                setOpen(false);
                navigate("/notifications");
              }}
            >
              See all notifications
            </button>
          </div>
        </div>
      )}
    </div>
  );
}