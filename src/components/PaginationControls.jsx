import React, { useState, useEffect } from "react";
import {
  Pagination as PaginationNav,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";

export const PAGE_SIZE = 5;

/**
 * Case-insensitive substring match for a row against a list of field names,
 * plus optional equality filters. Used together with SearchInput and
 * FilterSelect. An empty query and empty filters match everything.
 *
 * Example:
 *   const filtered = useMemo(
 *     () =>
 *       rows.filter((r) =>
 *         matchesQuery(r, ["name", "phone"], query, { status: statusFilter }),
 *       ),
 *     [rows, query, statusFilter],
 *   );
 */
export function matchesQuery(row, fields, query, filters) {
  const q = (query || "").trim().toLowerCase();
  if (q) {
    const matched = (fields || []).some((f) =>
      String(row?.[f] ?? "").toLowerCase().includes(q),
    );
    if (!matched) return false;
  }
  if (filters) {
    for (const [field, value] of Object.entries(filters)) {
      if (value == null || String(value).trim() === "") continue;
      if (String(row?.[field] ?? "") !== String(value)) return false;
    }
  }
  return true;
}

/**
 * Reusable client-side pagination. Given the full data array, returns the
 * slice for the current page plus <PaginationControls> to render below a table.
 *
 * Example:
 *   const { pageItems, Pag } = usePagination(rows);
 *   ...
 *   {pageItems.map(...)}
 *   <Pag />
 */
export function usePagination(data, pageSize = PAGE_SIZE) {
  const [page, setPage] = useState(0);
  const totalPages = Math.max(1, Math.ceil((data?.length || 0) / pageSize));

  // Reset to first page whenever the underlying data changes (e.g. after an
  // add/edit/delete reload) so the user lands back at page 1.
  useEffect(() => {
    setPage(0);
  }, [data]);

  const safePage = Math.min(page, totalPages - 1);
  const start = safePage * pageSize;
  const pageItems = (data || []).slice(start, start + pageSize);

  const Pag = () => (
    <PaginationNav className="mt-4">
      <PaginationContent>
        <PaginationItem>
          <PaginationPrevious
            onClick={(e) => {
              e.preventDefault();
              setPage((p) => Math.max(0, p - 1));
            }}
            className={safePage === 0 ? "pointer-events-none opacity-50" : ""}
          />
        </PaginationItem>
        {Array.from({ length: totalPages }).map((_, i) => (
          <PaginationItem key={i}>
            <PaginationLink
              isActive={i === safePage}
              onClick={(e) => {
                e.preventDefault();
                setPage(i);
              }}
            >
              {i + 1}
            </PaginationLink>
          </PaginationItem>
        ))}
        <PaginationItem>
          <PaginationNext
            onClick={(e) => {
              e.preventDefault();
              setPage((p) => Math.min(totalPages - 1, p + 1));
            }}
            className={
              safePage >= totalPages - 1 ? "pointer-events-none opacity-50" : ""
            }
          />
        </PaginationItem>
      </PaginationContent>
    </PaginationNav>
  );

  return { pageItems, Pag, safePage, totalPages, setPage };
}

export default usePagination;
