"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { apiFetch } from "../../../../src/lib/api-client";
import { usePageHeader } from "../../../../src/lib/page-header-context";
import { useToast } from "../../../../src/lib/toast-context";

const STAGES = ["applied", "screening", "interview", "offer", "hired", "rejected"] as const;
type Stage = (typeof STAGES)[number];

const STAGE_LABELS: Record<Stage, string> = {
  applied: "Applied",
  screening: "Screening",
  interview: "Interview",
  offer: "Offer",
  hired: "Hired",
  rejected: "Rejected",
};

const PAGE_SIZE = 200;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface Application {
  id: string;
  candidate_id: string;
  candidate_name: string;
  candidate_email: string;
  job_id: string;
  stage: Stage;
  created_at: string;
  updated_at: string;
}

interface Job {
  id: string;
  title: string;
  status: string;
}

interface ApiError {
  error?: { code?: string; message?: string };
}

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "not-found" }
  | { status: "ready"; job: Job; applications: Application[] };

class RequestError extends Error {}
class NotFoundError extends Error {}

// The list endpoints cap a page at 200 rows, so keep asking until a short page comes back.
async function fetchAll<T>(path: string): Promise<T[]> {
  const rows: T[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const separator = path.includes("?") ? "&" : "?";
    const { data, response } = await apiFetch<T[] | ApiError>(
      `${path}${separator}limit=${PAGE_SIZE}&offset=${offset}`,
    );
    if (!response.ok || !Array.isArray(data)) {
      const message = (data as ApiError | null)?.error?.message;
      throw new RequestError(message || `Request failed (${response.status})`);
    }
    rows.push(...data);
    if (data.length < PAGE_SIZE) return rows;
  }
}

function timeInStage(since: string, now: number): string {
  const ms = Math.max(0, now - new Date(since).getTime());
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m in stage`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h in stage`;
  const days = Math.floor(hours / 24);
  return `${days}d in stage`;
}

export default function JobApplicationsPage() {
  const { jobId } = useParams<{ jobId: string }>();
  const { setHeader } = usePageHeader();
  const { showToast } = useToast();
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [search, setSearch] = useState("");
  const [mobileStage, setMobileStage] = useState<Stage>("applied");
  const [now, setNow] = useState(() => Date.now());
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<Stage | null>(null);
  // Applications with a stage change in flight; they can't be moved again until it settles.
  // The ref is the guard (it updates immediately); the state only drives the "pending" styling.
  const pendingRef = useRef<Set<string>>(new Set());
  const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(new Set());

  const patchApplication = useCallback((id: string, patch: Partial<Application>) => {
    setState((prev) =>
      prev.status === "ready"
        ? { ...prev, applications: prev.applications.map((a) => (a.id === id ? { ...a, ...patch } : a)) }
        : prev,
    );
  }, []);

  // Optimistic move: the card jumps columns at once, and goes back if the server says no.
  const moveApplication = useCallback(
    async (app: Application, target: Stage) => {
      if (app.stage === target || pendingRef.current.has(app.id)) return;
      pendingRef.current.add(app.id);
      setPendingIds((prev) => new Set(prev).add(app.id));
      patchApplication(app.id, { stage: target });
      try {
        const { data, response } = await apiFetch<Application | ApiError>(`/api/applications/${app.id}`, {
          method: "PATCH",
          body: JSON.stringify({ stage: target }),
        });
        if (!response.ok || !data) {
          throw new RequestError(
            (data as ApiError | null)?.error?.message || `Could not move application (${response.status})`,
          );
        }
        patchApplication(app.id, { stage: target, updated_at: (data as Application).updated_at });
        setNow(Date.now());
        showToast(`Moved to ${STAGE_LABELS[target]}`, "success");
      } catch (err) {
        patchApplication(app.id, { stage: app.stage, updated_at: app.updated_at });
        showToast(
          err instanceof RequestError ? err.message : "Network error. The application was not moved.",
          "error",
        );
      } finally {
        pendingRef.current.delete(app.id);
        setPendingIds((prev) => {
          const next = new Set(prev);
          next.delete(app.id);
          return next;
        });
      }
    },
    [patchApplication, showToast],
  );

  const load = useCallback(async () => {
    setState({ status: "loading" });
    try {
      if (!UUID_PATTERN.test(jobId)) throw new NotFoundError();
      // There is no GET /api/jobs/:id, so find the job in the company's job list.
      const [jobs, applications] = await Promise.all([
        fetchAll<Job>("/api/jobs"),
        fetchAll<Application>(`/api/applications?job_id=${encodeURIComponent(jobId)}`),
      ]);
      const job = jobs.find((j) => j.id === jobId);
      if (!job) throw new NotFoundError();
      setNow(Date.now());
      setState({ status: "ready", job, applications });
    } catch (err) {
      if (err instanceof NotFoundError) {
        setState({ status: "not-found" });
      } else {
        setState({
          status: "error",
          message: err instanceof RequestError ? err.message : "Network error. Check your connection.",
        });
      }
    }
  }, [jobId]);

  useEffect(() => {
    void load();
  }, [load]);

  const jobTitle = state.status === "ready" ? state.job.title : null;
  useEffect(() => {
    setHeader({
      title: jobTitle ?? "Applications",
      action: (
        <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
          <Link href={`/jobs/${jobId}/ranking`} className="btn-accent">
            Top applicants
          </Link>
          <Link href="/jobs" className="btn-secondary">
            ← All jobs
          </Link>
        </div>
      ),
    });
  }, [jobTitle, jobId, setHeader]);

  // Reset the shared header when leaving, so the next page doesn't inherit it.
  useEffect(() => () => setHeader({ title: "HireFlow" }), [setHeader]);

  const grouped = useMemo(() => {
    const byStage = Object.fromEntries(STAGES.map((s) => [s, [] as Application[]])) as Record<
      Stage,
      Application[]
    >;
    if (state.status === "ready") {
      const q = search.trim().toLowerCase();
      for (const app of state.applications) {
        if (q && !app.candidate_name.toLowerCase().includes(q) && !app.candidate_email.toLowerCase().includes(q)) {
          continue;
        }
        byStage[app.stage]?.push(app);
      }
    }
    return byStage;
  }, [state, search]);

  if (state.status === "loading") {
    return (
      <div className="board" aria-busy="true" aria-label="Loading applications">
        {STAGES.map((stage) => (
          <section key={stage} className="board-column">
            <ColumnHeader stage={stage} count={null} />
            <div className="board-column-body">
              {[0, 1].map((i) => (
                <div key={i} className="app-card app-card-skeleton" />
              ))}
            </div>
          </section>
        ))}
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="card board-message" role="alert">
        <h2>Couldn&apos;t load applications</h2>
        <p>{state.message}</p>
        <button type="button" className="btn-primary" onClick={() => void load()}>
          Try again
        </button>
      </div>
    );
  }

  if (state.status === "not-found") {
    return (
      <div className="card board-message">
        <h2>Job not found</h2>
        <p>This job doesn&apos;t exist or belongs to another company.</p>
        <Link href="/jobs" className="btn-primary">
          Back to jobs
        </Link>
      </div>
    );
  }

  const total = state.applications.length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <div className="board-toolbar">
        <div className="board-summary-pills">
          <span className="board-pill">
            {total === 1 ? "1 application" : `${total} applications`}
          </span>
          <span className={`status-pill status-${state.job.status}`}>
            <span className="status-dot" aria-hidden="true" />
            {state.job.status === "open" ? "Open job" : "Closed job"}
          </span>
        </div>
        {total > 0 && (
          <input
            type="search"
            className="input-field board-search"
            placeholder="Filter by name or email…"
            aria-label="Filter applicants by name or email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        )}
      </div>

      {total === 0 ? (
        <div className="card board-message">
          <h2>No one has applied to this job yet</h2>
          <p>Applications will appear here, grouped by stage, as candidates apply.</p>
        </div>
      ) : (
        <>
          <div className="board-stage-tabs" role="tablist" aria-label="Filter by pipeline stage">
            {STAGES.map((stage) => {
              const active = mobileStage === stage;
              return (
                <button
                  key={stage}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`board-stage-tab${active ? " board-stage-tab-active" : ""}`}
                  onClick={() => setMobileStage(stage)}
                >
                  <span className="stage-dot" style={{ backgroundColor: `var(--stage-${stage})` }} />
                  <span>{STAGE_LABELS[stage]}</span>
                  <span className="board-stage-tab-count">{grouped[stage].length}</span>
                </button>
              );
            })}
          </div>
          <div className="board">
            {STAGES.map((stage) => (
              <section
                key={stage}
                className={`board-column${dragOverStage === stage ? " board-column-drop" : ""}${
                  mobileStage !== stage ? " board-column-mobile-hidden" : ""
                }`}
              aria-label={`${STAGE_LABELS[stage]} column`}
              onDragOver={(e) => {
                if (!draggingId) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                setDragOverStage(stage);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setDragOverStage((current) => (current === stage ? null : current));
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                const dropped = state.applications.find((a) => a.id === draggingId);
                setDraggingId(null);
                setDragOverStage(null);
                if (dropped) void moveApplication(dropped, stage);
              }}
            >
              <ColumnHeader stage={stage} count={grouped[stage].length} />
              <div className="board-column-body">
                {grouped[stage].length === 0 ? (
                  <p className="board-column-empty">No applicants</p>
                ) : (
                  grouped[stage].map((app) => {
                    const isPending = pendingIds.has(app.id);
                    return (
                      <div
                        key={app.id}
                        className={`app-card${draggingId === app.id ? " app-card-dragging" : ""}${
                          isPending ? " app-card-pending" : ""
                        }`}
                        draggable={!isPending}
                        onDragStart={(e) => {
                          e.dataTransfer.effectAllowed = "move";
                          e.dataTransfer.setData("text/plain", app.id);
                          setDraggingId(app.id);
                        }}
                        onDragEnd={() => {
                          setDraggingId(null);
                          setDragOverStage(null);
                        }}
                      >
                        <Link
                          href={`/applications/${app.id}`}
                          className="app-card-link"
                          draggable={false}
                          aria-label={`${app.candidate_name}, ${STAGE_LABELS[stage]}`}
                        >
                          <div className="app-card-top">
                            <span className="app-avatar" aria-hidden="true">
                              {initials(app.candidate_name)}
                            </span>
                            <div className="app-card-identity">
                              <span className="app-card-name">{app.candidate_name}</span>
                              <span className="app-card-email">{app.candidate_email}</span>
                            </div>
                            <span className="app-drag-handle" aria-hidden="true" title="Drag to move">
                              ⋮⋮
                            </span>
                          </div>
                          <span className="app-card-meta" title={new Date(app.updated_at).toLocaleString()}>
                            {timeInStage(app.updated_at, now)}
                          </span>
                        </Link>
                        <select
                          className="move-select"
                          value=""
                          disabled={isPending}
                          aria-label={`Move ${app.candidate_name} to another stage`}
                          onChange={(e) => void moveApplication(app, e.target.value as Stage)}
                        >
                          <option value="" disabled>
                            Move to ▾
                          </option>
                          {STAGES.filter((s) => s !== app.stage).map((s) => (
                            <option key={s} value={s}>
                              {STAGE_LABELS[s]}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          ))}
          </div>
        </>
      )}
    </div>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function ColumnHeader({ stage, count }: { stage: Stage; count: number | null }) {
  return (
    <header className="board-column-header" style={{ borderTopColor: `var(--stage-${stage})` }}>
      <span className="stage-dot" style={{ backgroundColor: `var(--stage-${stage})` }} />
      <h2>{STAGE_LABELS[stage]}</h2>
      <span className="board-count">{count ?? "–"}</span>
    </header>
  );
}
