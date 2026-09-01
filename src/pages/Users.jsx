import React, { useState, useEffect, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table";
import { ShieldCheck, UserCog } from "lucide-react";
import usePagination, {
  matchesQuery,
} from "@/components/PaginationControls";
import SearchInput from "@/components/SearchInput";
import FilterSelect from "@/components/FilterSelect";
import BackButton from "@/components/BackButton";

const roles = [
  "admin",
  "owner",
  "sales_manager",
  "store_manager",
  "sales_agent",
];

export default function Users() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [invitePhone, setInvitePhone] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("sales_agent");
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const filtered = useMemo(
    () =>
      users.filter((r) =>
        matchesQuery(r, ["full_name", "phone", "email", "role"], query, {
          role: roleFilter,
        }),
      ),
    [users, query, roleFilter],
  );
  const { pageItems, Pag } = usePagination(filtered);

  const load = async () => {
    try {
      setUsers(await base44.entities.User.list());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const changeRole = async (id, role) => {
    try {
      await base44.entities.User.update(id, { role });
      setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, role } : u)));
      toast({ title: "Role updated" });
    } catch (e) {
      toast({
        title: "Failed",
        description: String(e?.message || e),
        variant: "destructive",
      });
    }
  };

  const sendInvite = async () => {
    setSaving(true);
    try {
      await base44.users.inviteUser(
        invitePhone.trim(),
        inviteRole.trim(),
        inviteEmail.trim() || undefined,
      );
      toast({
        title: "Invite sent",
        description: invitePhone,
      });
      setInviteOpen(false);
      setInvitePhone("");
      setInviteEmail("");
      setTimeout(load, 1500);
    } catch (e) {
      toast({
        title: "Failed",
        description: String(e?.message || e),
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <div className="flex items-center gap-3">
          <BackButton />
          <h1 className="text-2xl font-semibold tracking-tight">Users & Roles</h1>
        </div>
        <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
          <DialogTrigger asChild>
            <Button>
              <UserCog className="h-4 w-4" /> Invite User
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Invite a new user</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div>
                <Label>Phone number</Label>
                <input
                  className="mt-1 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm"
                  value={invitePhone}
                  onChange={(e) => setInvitePhone(e.target.value)}
                  placeholder="+256 700 000 000"
                />
              </div>
              <div>
                <Label>Email (optional)</Label>
                <input
                  className="mt-1 flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="name@example.com"
                />
              </div>
              <div>
                <Label>Initial role (set after they register)</Label>
                <select
                  className="mt-1 flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                >
                  {roles.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <DialogFooter>
              <Button
                onClick={sendInvite}
                disabled={saving || !invitePhone.trim()}
              >
                {saving ? "Sending…" : "Send invite"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2 sm:gap-3">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search by name, phone, email or role…"
          noMargin
        />
        <FilterSelect
          label="Role"
          value={roleFilter}
          onChange={setRoleFilter}
          options={[
            { value: "admin", label: "Admin" },
            { value: "owner", label: "Owner" },
            { value: "sales_manager", label: "Sales Manager" },
            { value: "store_manager", label: "Store Manager" },
            { value: "sales_agent", label: "Sales Agent" },
          ]}
        />
      </div>

      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead className="w-44">Role</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && (
              <TableRow>
                <TableCell colSpan={3}>Loading…</TableCell>
              </TableRow>
            )}
            {!loading && filtered.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={3}
                  className="text-center text-muted-foreground py-8"
                >
                  {users.length === 0
                    ? "No users yet."
                    : `No results for "${query}".`}
                </TableCell>
              </TableRow>
            )}
            {!loading && pageItems.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-medium">
                    {u.full_name || "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {u.phone}
                    {u.email ? (
                      <span className="block text-xs">{u.email}</span>
                    ) : null}
                  </TableCell>
                  <TableCell>
                    <select
                      value={u.role || "user"}
                      onChange={(e) => changeRole(u.id, e.target.value)}
                      disabled={u.id === user?.id}
                      className="flex h-8 w-36 rounded-md border border-input bg-transparent px-2 text-sm disabled:opacity-60"
                    >
                      {roles.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </div>

      <Pag />

      <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
        <ShieldCheck className="h-4 w-4" /> Invited users appear here after they
        accept the invite and set a password — then assign their role.
      </p>
    </div>
  );
}
