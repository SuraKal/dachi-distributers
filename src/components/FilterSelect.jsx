import React from "react";

/**
 * Reusable dropdown filter for list pages. An empty value ("All") matches
 * every row; otherwise the selected value must equal the row field.
 */
export default function FilterSelect({
  label,
  value,
  onChange,
  options = [],
  placeholder = "All",
}) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      {label ? (
        <span className="whitespace-nowrap text-xs text-muted-foreground">
          {label}
        </span>
      ) : null}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 min-w-[130px] whitespace-nowrap rounded-md border border-input bg-transparent px-3 text-sm"
      >
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}