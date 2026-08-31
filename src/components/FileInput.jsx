import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Label } from "@/components/ui/label";
import { Upload, Paperclip } from "lucide-react";

/**
 * @param {object} props
 * @param {string} [props.label]
 * @param {string} [props.value]
 * @param {(url: string) => void} [props.onChange]
 * @param {string} [props.accept]
 */
export default function FileInput({ label, value, onChange, accept }) {
  const [uploading, setUploading] = useState(false);
  const handle = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await base44.integrations.Core.UploadFile({ file });
      onChange(res.file_url);
    } catch (err) {
      alert("Upload failed: " + (err?.message || err));
    } finally {
      setUploading(false);
    }
  };
  return (
    <div className="grid gap-1.5">
      {label && <Label>{label}</Label>}
      <div className="flex items-center gap-2">
        <label className="inline-flex items-center gap-2 rounded-md border border-input bg-transparent px-3 py-1.5 text-sm cursor-pointer hover:bg-accent">
          <Upload className="h-4 w-4" />
          {value ? "Replace file" : "Upload file"}
          <input
            type="file"
            accept={accept}
            onChange={handle}
            className="hidden"
          />
        </label>
        {uploading && (
          <span className="text-xs text-muted-foreground">Uploading…</span>
        )}
      </div>
      {value && (
        <a
          href={value}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-xs text-primary underline"
        >
          <Paperclip className="h-3 w-3" /> View uploaded file
        </a>
      )}
    </div>
  );
}
