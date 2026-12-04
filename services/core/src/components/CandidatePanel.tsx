"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiFetch } from "../lib/api-client";
import { ErrorState, SkeletonBlocks } from "./StateViews";

interface CandidateDetail {
  id: string;
  name: string;
  email: string;
  resume_text: string | null;
  resume_uri: string | null;
  created_at: string;
}

// Slide-in panel with one candidate's details, resume and tags.
export function CandidatePanel({ candidateId, onClose }: { candidateId: string; onClose: () => void }) {
  const [candidate, setCandidate] = useState<CandidateDetail | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Details and tags are independent, so fetch them at the same time.
      const [detail, tagList] = await Promise.all([
        apiFetch<CandidateDetail>(`/api/candidates/${candidateId}`),
        apiFetch<{ tags: string[] }>(`/api/candidates/${candidateId}/tags`),
      ]);
      if (!detail.response.ok || !detail.data) {
        setError("We couldn't load this candidate.");
        return;
      }
      setCandidate(detail.data);
      setTags(tagList.response.ok && tagList.data ? tagList.data.tags : []);
    } catch {
      setError("We couldn't reach the server. Check your connection.");
    } finally {
      setLoading(false);
    }
  }, [candidateId]);

  useEffect(() => {
    void load();
  }, [load]);

  // Escape closes the panel, like most dialogs.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="panel-backdrop" onClick={onClose}>
      <aside
        className="side-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Candidate details"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="side-panel-header">
          <h2>{candidate ? candidate.name : "Candidate"}</h2>
          <button type="button" className="btn-secondary btn-small" onClick={onClose} autoFocus>
            Close
          </button>
        </div>

        {loading ? (
          <SkeletonBlocks count={4} height={28} />
        ) : error || !candidate ? (
          <ErrorState message={error ?? "We couldn't load this candidate."} onRetry={() => void load()} />
        ) : (
          <div className="side-panel-body">
            <dl className="detail-list">
              <dt>Email</dt>
              <dd>
                <a href={`mailto:${candidate.email}`}>{candidate.email}</a>
              </dd>
              <dt>Added on</dt>
              <dd>{new Date(candidate.created_at).toLocaleDateString("en-IN", { dateStyle: "medium" })}</dd>
            </dl>

            <section>
              <h3 className="panel-section-title">Tags</h3>
              {tags.length === 0 ? (
                <p className="cell-muted">No tags yet.</p>
              ) : (
                <ul className="tag-list">
                  {tags.map((tag) => (
                    <li key={tag} className="tag-pill">
                      {tag}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <h3 className="panel-section-title">Resume</h3>
              {candidate.resume_text ? (
                <pre className="resume-box">{candidate.resume_text}</pre>
              ) : (
                <p className="cell-muted">No resume text on file.</p>
              )}
            </section>
          </div>
        )}
      </aside>
    </div>
  );
}
