"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { apiFetch } from "../../../../src/lib/api-client";
import { usePageHeader } from "../../../../src/lib/page-header-context";
import { EmptyState, ErrorState, SkeletonBlocks } from "../../../../src/components/StateViews";
import "./ranking.css";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LIMIT_OPTIONS = [5, 10, 25, 50] as const;
const DEFAULT_LIMIT = 10;
const JOBS_PAGE_SIZE = 200;

interface RankedApplicant {
  rank: number;
  application_id: string;
  candidate_id: string;
  name: string;
  email: string;
  stage: string;
  score: number;
  reason: string;
  quote: string;
  method: string;
}

interface Job {
  id: string;
  title: string;
}

interface ApiError {
  error?: { code?: string; message?: string };
}

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "not-found" }
  | { status: "ready"; applicants: RankedApplicant[] };

class RequestError extends Error {}

// There is no GET /api/jobs/:id, so find the job's title in the company's job list.
// The title is only a label, so a failure here must not break the page.
async function loadJobTitle(jobId: string): Promise<string | null> {
  try {
    for (let offset = 0; ; offset += JOBS_PAGE_SIZE) {
      const { data, response } = await apiFetch<Job[]>(`/api/jobs?limit=${JOBS_PAGE_SIZE}&offset=${offset}`);
      if (!response.ok || !Array.isArray(data)) return null;
      const job = data.find((item) => item.id === jobId);
      if (job) return job.title;
      if (data.length < JOBS_PAGE_SIZE) return null;
    }
  } catch {
    return null;
  }
}

export default function JobRankingPage() {
  const { jobId } = useParams<{ jobId: string }>();
  const { setHeader } = usePageHeader();
  const [limit, setLimit] = useState<number>(DEFAULT_LIMIT);
  const [jobTitle, setJobTitle] = useState<string | null>(null);
  const [rankedAt, setRankedAt] = useState<string | null>(null);
  const [state, setState] = useState<LoadState>({ status: "loading" });

  const load = useCallback(async () => {
    setState({ status: "loading" });
    if (!UUID_PATTERN.test(jobId)) {
      setState({ status: "not-found" });
      return;
    }
    try {
      const { data, response } = await apiFetch<RankedApplicant[] | ApiError>(
        `/api/jobs/${encodeURIComponent(jobId)}/ranking?limit=${limit}`,
      );
      if (response.status === 404) {
        setState({ status: "not-found" });
        return;
      }
      if (!response.ok || !Array.isArray(data)) {
        const message = (data as ApiError | null)?.error?.message;
        throw new RequestError(message || `Request failed (${response.status})`);
      }
      setRankedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false }));
      setState({ status: "ready", applicants: data });
    } catch (err) {
      setState({
        status: "error",
        message: err instanceof RequestError ? err.message : "Network error. Check your connection.",
      });
    }
  }, [jobId, limit]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    let cancelled = false;
    if (UUID_PATTERN.test(jobId)) {
      void loadJobTitle(jobId).then((title) => {
        if (!cancelled) setJobTitle(title);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [jobId]);

  useEffect(() => {
    setHeader({
      title: jobTitle ? `Top applicants: ${jobTitle}` : "Top applicants",
      action: (
        <Link href={`/jobs/${jobId}/applications`} className="btn-secondary">
          Applications board
        </Link>
      ),
    });
  }, [jobTitle, jobId, setHeader]);

  // Reset the shared header when leaving, so the next page doesn't inherit it.
  useEffect(() => () => setHeader({ title: "HireFlow" }), [setHeader]);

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

  return (
    <div className="ranking">
      <div className="ranking-toolbar">
        <p className="ranking-summary">
          {state.status === "ready"
            ? state.applicants.length === 0
              ? "No applicants yet"
              : `Best ${state.applicants.length === 1 ? "match" : `${state.applicants.length} matches`}, ranked by how well each resume fits the job${rankedAt ? ` · Ranked at ${rankedAt}` : ""}`
            : "Ranking applicants…"}
        </p>
        <label className="ranking-limit">
          Show top
          <select value={limit} onChange={(event) => setLimit(Number(event.target.value))}>
            {LIMIT_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
      </div>

      {state.status === "loading" ? <SkeletonBlocks count={4} height={110} /> : null}

      {state.status === "error" ? <ErrorState message={state.message} onRetry={() => void load()} /> : null}

      {state.status === "ready" && state.applicants.length === 0 ? (
        <EmptyState
          title="No one has applied to this job yet"
          message="Applicants appear here, best match first, as soon as candidates apply."
        />
      ) : null}

      {state.status === "ready" && state.applicants.length > 0 ? (
        <ol className="ranking-list">
          {state.applicants.map((applicant) => (
            <li
              key={applicant.application_id}
              className={`card ranking-item${applicant.rank === 1 ? " ranking-item-top1" : ""}`}
            >
              <span
                className={`ranking-position${applicant.rank <= 3 ? " ranking-position-top" : ""}`}
                aria-label={`Rank ${applicant.rank}`}
              >
                #{applicant.rank}
              </span>
              <div className="ranking-body">
                <div className="ranking-head">
                  <div>
                    <Link href={`/applications/${applicant.application_id}`} className="ranking-name">
                      {applicant.name}
                    </Link>
                    <div className="ranking-email">{applicant.email}</div>
                  </div>
                  <div className="ranking-meta">
                    <span
                      className={`ranking-method${applicant.method === "llm" ? "" : " ranking-method-fallback"}`}
                      title={
                        applicant.method === "llm"
                          ? "LLM Ranked: scored by Groq LLM against the job description with a verified resume quote."
                          : "Similarity: fallback TF-IDF cosine similarity between resume and job description."
                      }
                      style={{ cursor: "help" }}
                    >
                      {applicant.method === "llm" ? "LLM Ranked" : "Similarity"}
                    </span>
                    <span className="ranking-stage">{applicant.stage}</span>
                    <span className="ranking-score" aria-label={`Match score ${applicant.score} out of 100`}>
                      <span className="ranking-meter" aria-hidden="true">
                        <span className="ranking-meter-fill" style={{ display: "block", width: `${applicant.score}%` }} />
                      </span>
                      {applicant.score}
                    </span>
                  </div>
                </div>
                <p className="ranking-reason">{applicant.reason}</p>
                {applicant.quote ? (
                  <blockquote className="ranking-quote">&ldquo;{applicant.quote}&rdquo;</blockquote>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}
