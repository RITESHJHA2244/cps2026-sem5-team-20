"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { apiFetch } from "../../../src/lib/api-client";
import { usePageHeader } from "../../../src/lib/page-header-context";
import { useToast } from "../../../src/lib/toast-context";

interface ApplicationDetail {
  id: string;
  stage: string;
  created_at: string;
  updated_at: string;
  candidate: { id: string; name: string; email: string };
  job: { id: string; title: string };
}

interface Note {
  id: string;
  author_email: string;
  body: string;
  created_at: string;
}

type LoadState = "loading" | "ready" | "not-found" | "error";

const STAGES = ["applied", "screening", "interview", "offer", "hired", "rejected"] as const;

const STAGE_LABELS: Record<string, string> = {
  applied: "Applied",
  screening: "Screening",
  interview: "Interview",
  offer: "Offer",
  hired: "Hired",
  rejected: "Rejected",
};

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export default function ApplicationDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { setHeader } = usePageHeader();
  const { showToast } = useToast();

  const [state, setState] = useState<LoadState>("loading");
  const [application, setApplication] = useState<ApplicationDetail | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [notesError, setNotesError] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [updatingStage, setUpdatingStage] = useState(false);
  const [rankInfo, setRankInfo] = useState<{ rank: number } | null>(null);

  useEffect(() => {
    setHeader({ title: "Application" });
  }, [setHeader]);

  const loadNotes = useCallback(async () => {
    try {
      const { data, response } = await apiFetch<Note[]>(`/api/applications/${id}/notes`);
      if (response.ok && Array.isArray(data)) {
        setNotes(data);
        setNotesError(false);
      } else {
        setNotesError(true);
      }
    } catch {
      setNotesError(true);
    }
  }, [id]);

  const load = useCallback(async () => {
    setState("loading");
    try {
      const { data, response } = await apiFetch<ApplicationDetail>(`/api/applications/${id}`);
      if (response.status === 404) {
        setState("not-found");
        return;
      }
      if (!response.ok || !data) {
        setState("error");
        return;
      }
      setApplication(data);
      setState("ready");
      void apiFetch<Array<{ application_id: string; rank: number }>>(
        `/api/jobs/${encodeURIComponent(data.job.id)}/ranking?limit=200`,
      ).then(({ data: ranking, response: rankRes }) => {
        if (rankRes.ok && Array.isArray(ranking)) {
          const match = ranking.find((r) => r.application_id === data.id);
          if (match) {
            setRankInfo({ rank: match.rank });
          }
        }
      }).catch(() => {});
      await loadNotes();
    } catch {
      setState("error");
    }
  }, [id, loadNotes]);

  useEffect(() => {
    void load();
  }, [load]);

  async function changeStage(nextStage: string) {
    if (!application || application.stage === nextStage || updatingStage) return;
    const prevStage = application.stage;
    setUpdatingStage(true);
    setApplication({ ...application, stage: nextStage });
    try {
      const { data, response } = await apiFetch<ApplicationDetail>(`/api/applications/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ stage: nextStage }),
      });
      if (!response.ok || !data) {
        setApplication((cur) => (cur ? { ...cur, stage: prevStage } : cur));
        showToast("Could not update stage. Please try again.", "error");
        return;
      }
      setApplication((cur) => (cur ? { ...cur, stage: data.stage, updated_at: data.updated_at } : cur));
      showToast(`Moved to ${STAGE_LABELS[nextStage] ?? nextStage}`, "success");
    } catch {
      setApplication((cur) => (cur ? { ...cur, stage: prevStage } : cur));
      showToast("Could not update stage. Please try again.", "error");
    } finally {
      setUpdatingStage(false);
    }
  }

  async function submitNote() {
    const body = draft.trim();
    if (!body || saving) {
      return;
    }
    setSaving(true);
    try {
      const { response } = await apiFetch(`/api/applications/${id}/notes`, {
        method: "POST",
        body: JSON.stringify({ body }),
      });
      if (!response.ok) {
        showToast("Could not save the note. Please try again.", "error");
        return;
      }
      setDraft("");
      showToast("Note added");
      await loadNotes();
    } catch {
      showToast("Could not save the note. Please try again.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function addNote(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submitNote();
  }

  if (state === "loading") {
    return (
      <div className="card" role="status" aria-live="polite" style={{ color: "var(--color-text-muted)" }}>
        Loading application…
      </div>
    );
  }

  if (state === "not-found") {
    return (
      <div className="card" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        <h2 style={{ fontSize: "1.5rem" }}>Application not found</h2>
        <p style={{ color: "var(--color-text-muted)" }}>
          It may have been removed, or it belongs to another company.
        </p>
        <div>
          <Link href="/jobs" className="btn-secondary">
            Back to jobs
          </Link>
        </div>
      </div>
    );
  }

  if (state === "error" || !application) {
    return (
      <div className="card" role="alert" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        <h2 style={{ fontSize: "1.5rem" }}>Something went wrong</h2>
        <p style={{ color: "var(--color-text-muted)" }}>We could not load this application.</p>
        <div>
          <button type="button" className="btn-primary" onClick={() => void load()}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  const stageColor = `var(--stage-${application.stage}, var(--stage-applied))`;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px", maxWidth: "820px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}>
        <Link
          href={`/jobs/${application.job.id}/applications`}
          style={{ color: "var(--color-primary)", fontSize: "0.875rem", fontWeight: 500, textDecoration: "none" }}
        >
          ← Back to {application.job.title} board
        </Link>
        <Link href={`/jobs/${application.job.id}/ranking`} className="btn-accent btn-small">
          {rankInfo ? `Ranked #${rankInfo.rank} for this job →` : "Top applicants for this job →"}
        </Link>
      </div>

      <section className="card" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: "12px",
          }}
        >
          <div>
            <h1 style={{ fontSize: "2.25rem", lineHeight: "2.5rem", fontWeight: 600 }}>
              {application.candidate.name}
            </h1>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginTop: "4px" }}>
              <span style={{ color: "var(--color-text-muted)", fontSize: "0.9375rem" }}>
                {application.candidate.email}
              </span>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  // Only confirm when the browser really copied it (clipboard can be blocked).
                  const email = application.candidate.email;
                  if (!navigator.clipboard) {
                    showToast("Copying is not available in this browser.", "error");
                    return;
                  }
                  navigator.clipboard.writeText(email).then(
                    () => showToast("Email copied", "success"),
                    () => showToast("Could not copy the email.", "error"),
                  );
                }}
              >
                Copy
              </button>
            </div>
          </div>
          <span
            style={{
              backgroundColor: stageColor,
              color: "var(--color-text-inverse)",
              borderRadius: "var(--radius-pill)",
              padding: "4px 12px",
              fontSize: "0.75rem",
              fontWeight: 600,
              letterSpacing: "0.02em",
            }}
          >
            {STAGE_LABELS[application.stage] ?? application.stage}
          </span>
        </div>
        <div className="stage-stepper" role="group" aria-label="Pipeline stage">
          {STAGES.map((stage) => {
            const active = application.stage === stage;
            return (
              <button
                key={stage}
                type="button"
                disabled={updatingStage}
                aria-pressed={active}
                className={`stage-step${active ? " stage-step-active" : ""}`}
                style={active ? { borderColor: `var(--stage-${stage})`, backgroundColor: `var(--stage-${stage})` } : undefined}
                onClick={() => void changeStage(stage)}
              >
                <span
                  className="stage-dot"
                  style={{ backgroundColor: active ? "var(--color-text-inverse)" : `var(--stage-${stage})` }}
                />
                {STAGE_LABELS[stage]}
              </button>
            );
          })}
        </div>
        <dl
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "12px",
            borderTop: "1px solid var(--color-border-subtle)",
            paddingTop: "12px",
            fontSize: "0.8125rem",
          }}
        >
          <div>
            <dt style={{ color: "var(--color-text-muted)" }}>Applied for</dt>
            <dd style={{ fontWeight: 500, fontSize: "0.9375rem" }}>{application.job.title}</dd>
          </div>
          <div>
            <dt style={{ color: "var(--color-text-muted)" }}>Applied on</dt>
            <dd style={{ fontWeight: 500, fontSize: "0.9375rem" }}>{formatDate(application.created_at)}</dd>
          </div>
          <div>
            <dt style={{ color: "var(--color-text-muted)" }}>Last updated</dt>
            <dd style={{ fontWeight: 500, fontSize: "0.9375rem" }}>{formatDate(application.updated_at)}</dd>
          </div>
        </dl>
      </section>

      <section className="card" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
        <h2 style={{ fontSize: "1.75rem", lineHeight: "2rem", fontWeight: 600 }}>Notes</h2>

        <form onSubmit={addNote} style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <label htmlFor="new-note" style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>
            Add a note
          </label>
          <textarea
            id="new-note"
            className="input-field"
            rows={3}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                event.preventDefault();
                void submitNote();
              }
            }}
            placeholder="What did you learn about this candidate? (Ctrl/Cmd + Enter to save)"
            disabled={saving}
            style={{ resize: "vertical", fontFamily: "inherit" }}
          />
          <div>
            <button type="submit" className="btn-primary" disabled={saving || draft.trim().length === 0}>
              {saving ? "Saving…" : "Add note"}
            </button>
          </div>
        </form>

        {notesError ? (
          <div role="alert" style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
            <span style={{ color: "var(--stage-rejected)" }}>Could not load notes.</span>
            <button type="button" className="btn-secondary" onClick={() => void loadNotes()}>
              Retry
            </button>
          </div>
        ) : notes.length === 0 ? (
          <p style={{ color: "var(--color-text-muted)", fontSize: "0.9375rem" }}>
            No notes yet. Add the first one above.
          </p>
        ) : (
          <ul style={{ listStyle: "none", display: "flex", flexDirection: "column" }}>
            {notes.map((note) => (
              <li
                key={note.id}
                style={{
                  borderTop: "1px solid var(--color-border-subtle)",
                  padding: "12px 0",
                  display: "flex",
                  flexDirection: "column",
                  gap: "4px",
                }}
              >
                <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{note.body}</p>
                <span style={{ color: "var(--color-text-muted)", fontSize: "0.8125rem" }}>
                  {note.author_email} · {formatDate(note.created_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
