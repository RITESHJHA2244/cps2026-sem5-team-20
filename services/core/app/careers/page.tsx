"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CandidateHeader } from "../../src/components/CandidateHeader";
import { EmptyState, ErrorState, SkeletonBlocks } from "../../src/components/StateViews";
import { readCandidateSession, subscribeCandidateSession } from "../../src/lib/candidate-session";

interface OpenJob {
  id: string;
  title: string;
  description: string;
  company_name: string;
}

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; jobs: OpenJob[] };

const SNIPPET_LENGTH = 220;

function snippet(description: string): string {
  const text = description.trim();
  return text.length > SNIPPET_LENGTH ? `${text.slice(0, SNIPPET_LENGTH).trimEnd()}…` : text;
}

// Public page: the open jobs a candidate can pick from. No sign-in needed to browse.
export default function CareersPage() {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [search, setSearch] = useState("");
  const [companyFilter, setCompanyFilter] = useState<string>("all");
  const [appliedStages, setAppliedStages] = useState<Record<string, string>>({});

  useEffect(() => {
    const loadApplied = () => {
      const session = readCandidateSession();
      if (!session) {
        setAppliedStages({});
        return;
      }
      void fetch("/public/candidates/applications?limit=200", {
        headers: { Authorization: `Bearer ${session.token}` },
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((rows: Array<{ job_id: string; stage: string }> | null) => {
          if (!Array.isArray(rows)) return;
          const map: Record<string, string> = {};
          for (const r of rows) map[r.job_id] = r.stage;
          setAppliedStages(map);
        })
        .catch(() => {});
    };
    loadApplied();
    return subscribeCandidateSession(loadApplied);
  }, []);

  const load = useCallback(async () => {
    setState({ status: "loading" });
    try {
      const response = await fetch("/public/jobs?limit=200");
      const data = (await response.json().catch(() => null)) as OpenJob[] | null;
      if (!response.ok || !Array.isArray(data)) {
        setState({ status: "error", message: "We could not load the open jobs." });
        return;
      }
      setState({ status: "ready", jobs: data });
    } catch {
      setState({ status: "error", message: "Could not reach the server. Check your connection." });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div style={{ minHeight: "100vh", padding: "32px 16px", display: "flex", justifyContent: "center" }}>
      <div style={{ width: "100%", maxWidth: "760px", display: "flex", flexDirection: "column", gap: "24px" }}>
        <CandidateHeader />

        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <h1 style={{ fontSize: "2.25rem", lineHeight: "2.5rem", fontWeight: 600 }}>Open jobs</h1>
          <p style={{ color: "var(--color-text-muted)" }}>Pick a job and apply with your PDF resume.</p>
        </div>

        {state.status === "loading" && <SkeletonBlocks count={3} height={110} />}

        {state.status === "error" && <ErrorState message={state.message} onRetry={() => void load()} />}

        {state.status === "ready" && state.jobs.length === 0 && (
          <EmptyState title="No open jobs right now" message="Please check back soon." />
        )}

        {state.status === "ready" && state.jobs.length > 0 && (() => {
          const companies = Array.from(new Set(state.jobs.map((j) => j.company_name))).sort();
          const q = search.trim().toLowerCase();
          const filtered = state.jobs.filter((job) => {
            if (companyFilter !== "all" && job.company_name !== companyFilter) return false;
            if (q && !job.title.toLowerCase().includes(q) && !job.company_name.toLowerCase().includes(q)) return false;
            return true;
          });
          return (
            <>
              <div className="jobs-toolbar">
                {companies.length > 1 ? (
                  <div className="tab-switch" role="tablist" aria-label="Filter by company">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={companyFilter === "all"}
                      className={companyFilter === "all" ? "tab active" : "tab"}
                      onClick={() => setCompanyFilter("all")}
                    >
                      All companies
                    </button>
                    {companies.map((c) => (
                      <button
                        key={c}
                        type="button"
                        role="tab"
                        aria-selected={companyFilter === c}
                        className={companyFilter === c ? "tab active" : "tab"}
                        onClick={() => setCompanyFilter(c)}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div />
                )}
                <input
                  type="search"
                  className="input-field jobs-search"
                  placeholder="Search open roles…"
                  aria-label="Search open roles"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              {filtered.length === 0 ? (
                <EmptyState title="No matching roles" message="Try clearing your search or company filter." />
              ) : (
                <ul className="careers-grid">
                  {filtered.map((job) => {
                    const appliedStage = appliedStages[job.id];
                    return (
                      <li key={job.id} className="card careers-card">
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
                          <span className="careers-company">{job.company_name}</span>
                          {appliedStage && (
                            <span
                              className="status-pill"
                              style={{
                                backgroundColor: `var(--stage-${appliedStage}, var(--stage-applied))`,
                                color: "var(--color-text-inverse)",
                                textTransform: "capitalize",
                              }}
                            >
                              Applied · {appliedStage === "rejected" ? "Not selected" : appliedStage}
                            </span>
                          )}
                        </div>
                        <h2 style={{ fontSize: "1.45rem", lineHeight: "1.75rem", fontWeight: 600, overflowWrap: "anywhere" }}>
                          {job.title}
                        </h2>
                        {job.description.trim() !== "" && (
                          <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: "var(--color-text-muted)", fontSize: "0.9rem" }}>
                            {snippet(job.description)}
                          </p>
                        )}
                        <div style={{ marginTop: "auto", paddingTop: "8px" }}>
                          {appliedStage ? (
                            <Link href="/candidate/applications" className="btn-secondary btn-small">
                              View application →
                            </Link>
                          ) : (
                            <Link href={`/apply/${job.id}`} className="btn-primary btn-small">
                              View and apply →
                            </Link>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          );
        })()}
      </div>
    </div>
  );
}
