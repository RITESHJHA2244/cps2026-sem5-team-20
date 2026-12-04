"use client";

import React from "react";

// Loading, empty and error states shared by every list page, so they look the
// same everywhere (frontend brief: live data with empty, loading and error states).

export function SkeletonBlocks({ count, height }: { count: number; height: number }) {
  return (
    <div className="skeleton-list" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="skeleton" style={{ height }} />
      ))}
    </div>
  );
}

export function EmptyState({ title, message }: { title: string; message?: string }) {
  return (
    <div className="state-panel" role="status">
      <h3>{title}</h3>
      {message ? <p>{message}</p> : null}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="state-panel state-panel-error" role="alert">
      <h3>Something went wrong</h3>
      <p>{message}</p>
      <button type="button" className="btn-secondary" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}

export function Pager({
  offset,
  limit,
  count,
  hasMore,
  onChange,
}: {
  offset: number;
  limit: number;
  count: number;
  // Whether a page after this one exists. Pages learn it by asking for one
  // extra row, so Next is never enabled into an empty page.
  hasMore: boolean;
  onChange: (offset: number) => void;
}) {
  if (offset === 0 && !hasMore) {
    return null;
  }
  return (
    <nav className="pager" aria-label="Pagination">
      <span>
        Showing {count === 0 ? 0 : offset + 1}–{offset + count}
      </span>
      <div className="pager-buttons">
        <button
          type="button"
          className="btn-secondary"
          disabled={offset === 0}
          onClick={() => onChange(Math.max(0, offset - limit))}
        >
          Previous
        </button>
        <button
          type="button"
          className="btn-secondary"
          disabled={!hasMore}
          onClick={() => onChange(offset + limit)}
        >
          Next
        </button>
      </div>
    </nav>
  );
}
