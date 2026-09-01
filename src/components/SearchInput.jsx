import React from "react";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";

/**
 * Reusable search field for list pages. Pairs with matchesQuery() from
 * `@/components/PaginationControls`.
 */
export default function SearchInput({
  value,
  onChange,
  placeholder = "Search…",
  className = "",
  noMargin = false,
}) {
  return (
    <div
      className={`relative w-full sm:max-w-sm ${noMargin ? "" : "mb-4"} ${className}`}
    >
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="pl-9"
      />
    </div>
  );
}