"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "../../src/lib/api-client";
import { usePageHeader } from "../../src/lib/page-header-context";
import { useToast } from "../../src/lib/toast-context";
import { EmptyState, ErrorState, Pager, SkeletonBlocks } from "../../src/components/StateViews";

const PAGE_SIZE = 24;

type StatusFilter = "open" | "closed" | "all";

interface Job {
  id: string;
  title: string;
  description: string;
  status: "open" | "closed";
  headcount: number;
  created_at: string;
}

const TABS: { value: StatusFilter; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "closed", label: "Closed" },
  { value: "all", label: "All" },
];

function postedOn(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export default function JobsPage() {
  const { setHeader } = usePageHeader();
  const { showToast } = useToast();
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newHeadcount, setNewHeadcount] = useState(1);
  const [newDescription, setNewDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [status, setStatus] = useState<StatusFilter>("open");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setHeader({ title: "Jobs" });
  }, [setHeader]);

  useEffect(() => {
    const next = search.trim();
    if (next === debouncedSearch) return;
    const timer = setTimeout(() => {
      setDebouncedSearch(next);
      setOffset(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, debouncedSearch]);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    // One extra row tells us whether a next page exists.
    const params = new URLSearchParams({ limit: String(PAGE_SIZE + 1), offset: String(offset) });
    if (status !== "all") {
      params.set("status", status);
    }
    if (debouncedSearch) {
      params.set("q", debouncedSearch);
    }
    try {
      const { data, response } = await apiFetch<Job[]>(`/api/jobs?${params.toString()}`);
      if (!response.ok || !data) {
        setError("We couldn't load your jobs.");
        return;
      }
      // A page past the first can turn up empty, e.g. after closing its last
      // job. Step back a page instead of leaving the user with no pager.
      if (data.length === 0 && offset > 0) {
        setOffset(Math.max(0, offset - PAGE_SIZE));
        return;
      }
      setHasMore(data.length > PAGE_SIZE);
      setJobs(data.slice(0, PAGE_SIZE));
    } catch {
      setError("We couldn't reach the server. Check your connection.");
    } finally {
      setLoading(false);
    }
  }, [offset, status, debouncedSearch]);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  async function toggleStatus(job: Job) {
    const next = job.status === "open" ? "closed" : "open";
    setUpdatingId(job.id);
    try {
      const { response } = await apiFetch<Job>(`/api/jobs/${job.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: next }),
      });
      if (!response.ok) {
        showToast(`Couldn't ${next === "closed" ? "close" : "reopen"} "${job.title}". Try again.`, "error");
        return;
      }
      showToast(`${next === "closed" ? "Closed" : "Reopened"} "${job.title}"`, "success");
      // The job may no longer match the current tab, so reload the page of results.
      await loadJobs();
    } catch {
      showToast("We couldn't reach the server. Try again.", "error");
    } finally {
      setUpdatingId(null);
    }
  }

  function changeTab(next: StatusFilter) {
    setStatus(next);
    setOffset(0);
  }

  async function createJob(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = newTitle.trim();
    if (!title || creating) return;
    setCreating(true);
    try {
      const { response } = await apiFetch<Job>("/api/jobs", {
        method: "POST",
        body: JSON.stringify({
          title,
          description: newDescription.trim(),
          headcount: Number(newHeadcount) || 1,
          status: "open",
        }),
      });
      if (!response.ok) {
        showToast("Could not create the job. Please try again.", "error");
        return;
      }
      showToast(`Posted "${title}"`, "success");
      setNewTitle("");
      setNewHeadcount(1);
      setNewDescription("");
      setShowCreate(false);
      setStatus("open");
      setOffset(0);
      await loadJobs();
    } catch {
      showToast("We couldn't reach the server. Try again.", "error");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="page-stack">
      <div className="jobs-toolbar">
        <div className="tab-switch" role="tablist" aria-label="Filter jobs by status">
          {TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={status === tab.value}
              className={status === tab.value ? "tab active" : "tab"}
              onClick={() => changeTab(tab.value)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          <input
            type="search"
            className="input-field jobs-search"
            placeholder="Search all jobs by title…"
            aria-label="Search all jobs by title"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button
            type="button"
            className="btn-primary btn-small"
            onClick={() => setShowCreate((v) => !v)}
          >
            {showCreate ? "Cancel" : "+ Post a job"}
          </button>
        </div>
      </div>

      {showCreate && (
        <form
          className="card"
          onSubmit={createJob}
          style={{ display: "flex", flexDirection: "column", gap: "12px", maxWidth: "640px" }}
        >
          <h2 style={{ fontSize: "1.35rem", fontWeight: 600 }}>Post a new job</h2>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 120px", gap: "12px" }}>
            <input
              type="text"
              className="input-field"
              placeholder="Job title (e.g. Senior Backend Engineer)"
              aria-label="Job title"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              disabled={creating}
            />
            <input
              type="number"
              min={1}
              max={100}
              className="input-field"
              aria-label="Headcount"
              value={newHeadcount}
              onChange={(e) => setNewHeadcount(Number(e.target.value))}
              disabled={creating}
            />
          </div>
          <textarea
            className="input-field"
            rows={3}
            placeholder="Job description, key skills, and expectations…"
            aria-label="Job description"
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            disabled={creating}
            style={{ resize: "vertical", fontFamily: "inherit" }}
          />
          <div>
            <button type="submit" className="btn-primary btn-small" disabled={creating || !newTitle.trim()}>
              {creating ? "Posting…" : "Publish job"}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <SkeletonBlocks count={6} height={150} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void loadJobs()} />
      ) : jobs.length === 0 ? (
        <EmptyState
          title={
            debouncedSearch
              ? "No matching jobs"
              : status === "closed"
                ? "No closed jobs"
                : status === "open"
                  ? "No open jobs right now"
                  : "No jobs yet"
          }
          message={debouncedSearch ? "Try clearing your search filter." : "Jobs your company posts will show up here."}
        />
      ) : (
        <>
          <ul className="job-grid">
            {jobs.map((job) => (
              <li key={job.id} className="card job-card">
                <div className="job-card-top">
                  <h3>{job.title}</h3>
                  <span className={`status-pill status-${job.status}`}>
                    <span className="status-dot" aria-hidden="true" />
                    {job.status === "open" ? "Open" : "Closed"}
                  </span>
                </div>
                <p className="job-meta">
                  Hiring {job.headcount} · Posted {postedOn(job.created_at)}
                </p>
                <div className="job-actions">
                  <div className="job-actions-primary">
                    <Link className="btn-accent btn-small" href={`/jobs/${job.id}/ranking`}>
                      Top applicants
                    </Link>
                    <Link className="btn-secondary btn-small" href={`/jobs/${job.id}/applications`}>
                      Applications
                    </Link>
                  </div>
                  <button
                    type="button"
                    className="btn-ghost"
                    disabled={updatingId === job.id}
                    onClick={() => void toggleStatus(job)}
                  >
                    {updatingId === job.id ? "Saving…" : job.status === "open" ? "Close job" : "Reopen job"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <Pager offset={offset} limit={PAGE_SIZE} count={jobs.length} hasMore={hasMore} onChange={setOffset} />
        </>
      )}
    </div>
  );
}
