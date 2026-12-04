"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CandidateHeader } from "../../../src/components/CandidateHeader";
import { EmptyState, ErrorState, SkeletonBlocks } from "../../../src/components/StateViews";
import {
  clearCandidateSession,
  readCandidateSession,
  subscribeCandidateSession,
  type CandidateSession,
} from "../../../src/lib/candidate-session";

interface CandidateApplication {
  id: string;
  job_id: string;
  job_title: string;
  company_name: string;
  job_status: string;
  stage: string;
  created_at: string;
  updated_at: string;
}

const STAGE_LABELS: Record<string, string> = {
  applied: "Applied",
  screening: "Screening",
  interview: "Interview",
  offer: "Offer",
  hired: "Hired",
  // Candidates see a gentler label than the recruiter's internal stage name.
  rejected: "Not selected",
};

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export default function CandidateApplicationsPage() {
  const [session, setSession] = useState<CandidateSession | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [applications, setApplications] = useState<CandidateApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSession(readCandidateSession());
    setSessionChecked(true);
    return subscribeCandidateSession(() => setSession(readCandidateSession()));
  }, []);

  const load = useCallback(async () => {
    if (!session) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/public/candidates/applications?limit=200", {
        headers: { Authorization: `Bearer ${session.token}` },
      });
      if (response.status === 401) {
        clearCandidateSession();
        setSession(null);
        return;
      }
      if (!response.ok) {
        setError("We could not load your applications.");
        return;
      }
      const data = (await response.json()) as CandidateApplication[];
      setApplications(Array.isArray(data) ? data : []);
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    if (sessionChecked) {
      void load();
    }
  }, [sessionChecked, load]);

  return (
    <div style={{ minHeight: "100vh", padding: "32px 16px", display: "flex", justifyContent: "center" }}>
      <div style={{ width: "100%", maxWidth: "820px", display: "flex", flexDirection: "column", gap: "24px" }}>
        <CandidateHeader nextPath="/candidate/applications" />

        <div>
          <h1 style={{ fontSize: "2.25rem", lineHeight: "2.5rem", fontWeight: 600 }}>My applications</h1>
          <p style={{ color: "var(--color-text-muted)" }}>
            Track every role you have applied to and its current stage.
          </p>
        </div>

        {!sessionChecked ? null : !session ? (
          <section className="card" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 600 }}>Sign in to view your applications</h2>
            <p style={{ color: "var(--color-text-muted)" }}>
              Sign in with your candidate account to see your submitted applications and stages.
            </p>
            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
              <Link href="/candidate/login?next=%2Fcandidate%2Fapplications" className="btn-primary">
                Sign in
              </Link>
              <Link href="/candidate/signup?next=%2Fcandidate%2Fapplications" className="btn-secondary">
                Create account
              </Link>
            </div>
          </section>
        ) : loading ? (
          <SkeletonBlocks count={3} height={110} />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : applications.length === 0 ? (
          <EmptyState
            title="No applications yet"
            message="Once you apply to an open role, it will appear here with its current stage."
          />
        ) : (
          <ul className="careers-grid">
            {applications.map((app) => (
              <li key={app.id} className="card careers-card">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
                  <span className="careers-company">{app.company_name}</span>
                  <span
                    className="status-pill"
                    style={{
                      backgroundColor: `var(--stage-${app.stage}, var(--stage-applied))`,
                      color: "var(--color-text-inverse)",
                    }}
                  >
                    {STAGE_LABELS[app.stage] ?? app.stage}
                  </span>
                </div>
                <h2 style={{ fontSize: "1.35rem", lineHeight: "1.7rem", fontWeight: 600, overflowWrap: "anywhere" }}>
                  {app.job_title}
                </h2>
                <p className="job-meta">
                  Applied {formatDate(app.created_at)} · Updated {formatDate(app.updated_at)}
                </p>
                <div style={{ marginTop: "auto", paddingTop: "8px" }}>
                  <Link href={`/apply/${app.job_id}`} className="btn-secondary btn-small">
                    View role →
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
