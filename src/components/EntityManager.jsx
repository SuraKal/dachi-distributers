import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Pencil, Trash2, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import usePagination from "@/components/PaginationControls";

/**
 * @param {object} props
 * @param {string} props.title
 * @param {string} props.entityName
 * @param {Array<{ key: string; label: string; render?: (row: any) => any }>} props.columns
 * @param {Array<{ key: string; label: string; type?: string; options?: any[] }>} props.formFields
 * @param {(payload: any) => any} [props.onBeforeSave]
 * @param {string} [props.emptyMessage]
 * @param {(row: any) => string} [props.rowLink]
 */
export default function EntityManager({
  title,
  entityName,
  columns,
  formFields,
  onBeforeSave,
  emptyMessage,
  rowLink,
}) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const { pageItems, Pag } = usePagination(rows);

  const load = async () => {
    setLoading(true);
    const data = await base44.entities[entityName].list("-created_date", 200);
    setRows(data);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const blankForm = () => {
    const obj = {};
    formFields.forEach((f) => {
      obj[f.key] = f.type === "boolean" ? false : f.type === "number" ? 0 : "";
    });
    return obj;
  };

  const openAdd = () => {
    setEditing(null);
    setForm(blankForm());
    setDialogOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    const obj = {};
    formFields.forEach((f) => {
      obj[f.key] =
        row[f.key] ??
        (f.type === "boolean" ? false : f.type === "number" ? 0 : "");
    });
    setForm(obj);
    setDialogOpen(true);
  };

  const save = async () => {
    setSaving(true);
    try {
      const payload = { ...form };
      formFields.forEach((f) => {
        if (f.type === "number") payload[f.key] = Number(payload[f.key]) || 0;
      });
      const finalPayload = onBeforeSave ? onBeforeSave(payload) : payload;
      if (editing) {
        await base44.entities[entityName].update(editing.id, finalPayload);
      } else {
        await base44.entities[entityName].create(finalPayload);
      }
      setDialogOpen(false);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const remove = async (row) => {
    await base44.entities[entityName].delete(row.id);
    await load();
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <Button onClick={openAdd} className="gap-2">
          <Plus className="h-4 w-4" /> Add
        </Button>
      </div>

      <div className="rounded-xl border bg-card overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((c) => (
                <TableHead key={c.key}>{c.label}</TableHead>
              ))}
              <TableHead className="w-[80px] text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell
                  colSpan={columns.length + 1}
                  className="text-center text-muted-foreground py-8"
                >
                  Loading…
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={columns.length + 1}
                  className="text-center text-muted-foreground py-8"
                >
                  {emptyMessage || "No records yet."}
                </TableCell>
              </TableRow>
            ) : (
              pageItems.map((row) => (
                <TableRow key={row.id}>
                  {columns.map((c, idx) => (
                    <TableCell key={c.key}>
                      {idx === 0 && rowLink ? (
                        <Link
                          to={rowLink(row)}
                          className="text-primary font-medium hover:underline"
                        >
                          {c.render ? c.render(row) : row[c.key]}
                        </Link>
                      ) : c.render ? (
                        c.render(row)
                      ) : (
                        row[c.key]
                      )}
                    </TableCell>
                  ))}
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <button
                        onClick={() => openEdit(row)}
                        className="rounded p-1.5 hover:bg-accent"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => remove(row)}
                        className="rounded p-1.5 hover:bg-accent text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Pag />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing ? `Edit ${title}` : `Add ${title}`}
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            {formFields.map((f) => (
              <div key={f.key} className="grid gap-1.5">
                <Label htmlFor={f.key}>{f.label}</Label>
                {f.type === "select" ? (
                  <select
                    id={f.key}
                    value={form[f.key]}
                    onChange={(e) =>
                      setForm({ ...form, [f.key]: e.target.value })
                    }
                    className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                  >
                    {f.options.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                ) : f.type === "boolean" ? (
                  <button
                    type="button"
                    id={f.key}
                    onClick={() => setForm({ ...form, [f.key]: !form[f.key] })}
                    className={`h-9 w-16 rounded-full transition-colors ${form[f.key] ? "bg-primary" : "bg-muted"}`}
                  >
                    <span
                      className={`block h-7 w-7 rounded-full bg-white shadow transition-transform ${form[f.key] ? "translate-x-8" : "translate-x-1"}`}
                    />
                  </button>
                ) : (
                  <Input
                    id={f.key}
                    type={f.type === "number" ? "number" : "text"}
                    value={form[f.key]}
                    onChange={(e) =>
                      setForm({ ...form, [f.key]: e.target.value })
                    }
                  />
                )}
              </div>
            ))}
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button onClick={save} disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
