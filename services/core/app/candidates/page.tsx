"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch } from "../../src/lib/api-client";
import { usePageHeader } from "../../src/lib/page-header-context";
import { EmptyState, ErrorState, Pager, SkeletonBlocks } from "../../src/components/StateViews";
import { CandidatePanel } from "../../src/components/CandidatePanel";

const PAGE_SIZE = 50;

interface Candidate {
  id: string;
  name: string;
  email: string;
  resume_uri: string | null;
  created_at: string;
}

// Wraps each case-insensitive match of the query in <mark> so recruiters can see why a row matched.
function highlight(text: string, query: string): React.ReactNode {
  const needle = query.trim();
  if (!needle) {
    return text;
  }
  const lower = text.toLowerCase();
  const target = needle.toLowerCase();
  const parts: React.ReactNode[] = [];
  let from = 0;
  let at = lower.indexOf(target);
  while (at !== -1) {
    if (at > from) parts.push(text.slice(from, at));
    parts.push(<mark key={at}>{text.slice(at, at + needle.length)}</mark>);
    from = at + needle.length;
    at = lower.indexOf(target, from);
  }
  parts.push(text.slice(from));
  return parts;
}

function addedOn(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export default function CandidatesPage() {
  const { setHeader } = usePageHeader();
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    setHeader({ title: "Candidates" });
  }, [setHeader]);

  // Wait until typing pauses before searching, so each keystroke doesn't fire a request.
  // Only a real change of search text resets to page 1, so the first render
  // (and typing spaces) can't undo a click on Next.
  useEffect(() => {
    const next = query.trim();
    if (next === search) {
      return;
    }
    const timer = setTimeout(() => {
      setSearch(next);
      setOffset(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [query, search]);

  const loadCandidates = useCallback(async () => {
    setLoading(true);
    setError(null);
    // The search endpoint returns up to 50 matches and takes no offset.
    const url = search
      ? `/api/candidates/search?q=${encodeURIComponent(search)}`
      : `/api/candidates?limit=${PAGE_SIZE + 1}&offset=${offset}`; // one extra row: is there a next page?
    try {
      const { data, response } = await apiFetch<Candidate[]>(url);
      if (!response.ok || !data) {
        setError("We couldn't load your candidates.");
        return;
      }
      // A page past the first can turn up empty (e.g. the list shrank since
      // the last page loaded). Step back a page instead of stranding the user.
      if (!search && data.length === 0 && offset > 0) {
        setOffset(Math.max(0, offset - PAGE_SIZE));
        return;
      }
      setHasMore(!search && data.length > PAGE_SIZE);
      setCandidates(search ? data : data.slice(0, PAGE_SIZE));
    } catch {
      setError("We couldn't reach the server. Check your connection.");
    } finally {
      setLoading(false);
    }
  }, [offset, search]);

  useEffect(() => {
    void loadCandidates();
  }, [loadCandidates]);

  const groupedCandidates = useMemo(() => {
    const byEmail = new Map<string, { candidate: Candidate; count: number }>();
    for (const c of candidates) {
      const key = c.email.trim().toLowerCase();
      const existing = byEmail.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        byEmail.set(key, { candidate: c, count: 1 });
      }
    }
    return Array.from(byEmail.values());
  }, [candidates]);

  return (
    <div className="page-stack">
      <div className="search-box">
        <label htmlFor="candidate-search" className="visually-hidden">
          Search candidates
        </label>
        <input
          id="candidate-search"
          type="search"
          className="input-field search-input"
          placeholder="Search by name, email or resume…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {search && !loading && !error ? (
          <p className="search-summary">
            {candidates.length === 50 ? "Showing the first 50 matches" : `${candidates.length} matching`} for “{search}”
          </p>
        ) : null}
      </div>

      {loading ? (
        <SkeletonBlocks count={8} height={44} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadCandidates()} />
      ) : candidates.length === 0 ? (
        search ? (
          <EmptyState title={`No candidates match “${search}”`} message="Try a different name, email or skill." />
        ) : (
          <EmptyState title="No candidates yet" message="Candidates who apply to your jobs will show up here." />
        )
      ) : (
        <>
          <div className="card table-card">
            <table className="data-table candidates-table">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Email</th>
                  <th scope="col">Added on</th>
                  <th scope="col">
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {groupedCandidates.map(({ candidate, count }) => (
                  <tr key={candidate.id}>
                    <td className="cell-strong">
                      {highlight(candidate.name, search)}
                      {count > 1 ? (
                        <span
                          className="board-pill"
                          style={{ marginLeft: "8px", padding: "1px 8px", fontSize: "0.7rem" }}
                          title={`${count} candidate records with this email`}
                        >
                          {count}×
                        </span>
                      ) : null}
                    </td>
                    <td>{highlight(candidate.email, search)}</td>
                    <td className="cell-muted">{addedOn(candidate.created_at)}</td>
                    <td className="cell-action">
                      <button
                        type="button"
                        className="btn-secondary btn-small"
                        onClick={() => setSelectedId(candidate.id)}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {search ? null : (
            <Pager offset={offset} limit={PAGE_SIZE} count={candidates.length} hasMore={hasMore} onChange={setOffset} />
          )}
        </>
      )}

      {selectedId ? <CandidatePanel candidateId={selectedId} onClose={() => setSelectedId(null)} /> : null}
    </div>
  );
}
