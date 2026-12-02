"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function PageControls({
  page,
  pages,
  onChange,
  label,
}: {
  page: number;
  pages: number;
  onChange: (page: number) => void;
  label: string;
}) {
  return (
    <nav className="page-controls" aria-label={label}>
      <button
        className="button-secondary"
        type="button"
        aria-label="Previous page"
        disabled={page === 0}
        onClick={() => onChange(page - 1)}
      >
        <ChevronLeft aria-hidden="true" size={16} />
      </button>
      <span aria-live="polite">
        {page + 1} of {Math.max(1, pages)}
      </span>
      <button
        className="button-secondary"
        type="button"
        aria-label="Next page"
        disabled={page + 1 >= pages}
        onClick={() => onChange(page + 1)}
      >
        <ChevronRight aria-hidden="true" size={16} />
      </button>
    </nav>
  );
}

export function PagedTable({
  headings,
  rows,
  label,
}: {
  headings: string[];
  rows: ReactNode[];
  label: string;
}) {
  const [page, setPage] = useState(0);
  const pages = Math.ceil(rows.length / 3);
  const current = Math.min(page, Math.max(0, pages - 1));
  return (
    <div className="paged-table">
      <table className="data-table">
        <caption className="sr-only">{label}</caption>
        <thead>
          <tr>
            {headings.map((heading) => (
              <th key={heading}>{heading}</th>
            ))}
          </tr>
        </thead>
        <tbody>{rows.slice(current * 3, current * 3 + 3)}</tbody>
      </table>
      {pages > 1 ? (
        <PageControls
          page={current}
          pages={pages}
          onChange={setPage}
          label={`${label} pages`}
        />
      ) : null}
    </div>
  );
}

export function PagedText({
  text,
  pageSize = 360,
  widePageSize,
}: {
  text: string;
  pageSize?: number;
  widePageSize?: number;
}) {
  const [page, setPage] = useState(0);
  const wide = useSyncExternalStore(subscribeWide, isWide, () => false);
  const size = wide && widePageSize ? widePageSize : pageSize;
  const chunks = text.match(
    new RegExp(`.{1,${size}}(?:\\s|$)|\\S{1,${size}}`, "gs"),
  ) ?? [text];
  const current = Math.min(page, chunks.length - 1);
  return (
    <div className="paged-text">
      <p>{chunks[current]}</p>
      {chunks.length > 1 ? (
        <PageControls
          page={current}
          pages={chunks.length}
          onChange={setPage}
          label="Text pages"
        />
      ) : null}
    </div>
  );
}

function subscribeWide(callback: () => void) {
  const media = window.matchMedia("(min-width: 64rem) and (min-height: 40rem)");
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function isWide() {
  return window.matchMedia("(min-width: 64rem) and (min-height: 40rem)")
    .matches;
}
