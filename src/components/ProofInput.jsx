import React from "react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import FileInput from "@/components/FileInput";

export default function ProofInput({ label = "Proof", value, onChange }) {
  return (
    <div className="grid gap-2 rounded-lg border p-3 bg-muted/40">
      {label && <Label>{label}</Label>}
      <Input
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Paste proof link / URL"
      />
      <div className="text-xs text-muted-foreground text-center">
        — or upload a file —
      </div>
      <FileInput value={value} onChange={onChange} />
    </div>
  );
}
