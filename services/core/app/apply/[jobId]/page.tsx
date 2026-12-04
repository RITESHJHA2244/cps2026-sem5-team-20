"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CandidateHeader } from "../../../src/components/CandidateHeader";
import {
  clearCandidateSession,
  readCandidateSession,
  subscribeCandidateSession,
  type CandidateSession,
} from "../../../src/lib/candidate-session";

interface PublicJob {
  id: string;
  title: string;
  description: string;
  status: string;
}

type LoadState = "loading" | "ready" | "not-found" | "error";

const MAX_RESUME_BYTES = 4 * 1024 * 1024;

function formatSize(bytes: number): string {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Checked again on the server, which reads the file itself. This only gives a
// quick, friendly message before anything is uploaded.
function checkFile(file: File | null): string | null {
  if (!file) return "Please choose your resume as a PDF file.";
  const looksLikePdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!looksLikePdf) return "The resume must be a PDF file.";
  if (file.size === 0) return "That file is empty. Please choose another PDF.";
  if (file.size > MAX_RESUME_BYTES) return "The resume must be 4 MB or smaller.";
  return null;
}

// Written messages for what the server can answer, so no raw backend text
// reaches the candidate.
function applyErrorMessage(status: number): string {
  if (status === 400)
    return "We could not read that file. Please choose a PDF with selectable text (not a scan), up to 4 MB.";
  if (status === 404) return "This job could not be found. It may have been removed.";
  if (status === 409) return "You have already applied to this job, or it is closed and no longer accepting applications.";
  if (status === 413) return "The resume must be 4 MB or smaller.";
  return "Something went wrong. Please try again.";
}

// Public page: a candidate opens a job link, signs in, and applies with a PDF resume.
export default function ApplyPage() {
  const params = useParams<{ jobId: string }>();
  const jobId = params.jobId;

  const [state, setState] = useState<LoadState>("loading");
  const [job, setJob] = useState<PublicJob | null>(null);
  const [session, setSession] = useState<CandidateSession | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  // The hidden file input keeps its own value; clear it when the file is removed,
  // or picking the same PDF again fires no change event.
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [alreadyStage, setAlreadyStage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const load = useCallback(async () => {
    setState("loading");
    try {
      const response = await fetch(`/public/jobs/${jobId}`);
      if (response.status === 404) {
        setState("not-found");
        return;
      }
      if (!response.ok) {
        setState("error");
        return;
      }
      setJob((await response.json()) as PublicJob);
      setState("ready");
    } catch {
      setState("error");
    }
  }, [jobId]);

  useEffect(() => {
    void load();
  }, [load]);

  // Follows sign-in and sign-out, also from the header, so the form never
  // keeps sending the token of someone who has signed out.
  useEffect(() => {
    setSession(readCandidateSession());
    setSessionChecked(true);
    return subscribeCandidateSession(() => setSession(readCandidateSession()));
  }, []);

  useEffect(() => {
    if (!session) {
      setAlreadyStage(null);
      return;
    }
    void fetch("/public/candidates/applications?limit=200", {
      headers: { Authorization: `Bearer ${session.token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((rows: Array<{ job_id: string; stage: string }> | null) => {
        if (!Array.isArray(rows)) return;
        const match = rows.find((r) => r.job_id === jobId);
        setAlreadyStage(match ? match.stage : null);
      })
      .catch(() => {});
  }, [session, jobId]);

  const applyPath = `/apply/${jobId}`;
  const nextQuery = `?next=${encodeURIComponent(applyPath)}`;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Read the session again, so a sign-out in the header always wins.
    const current = readCandidateSession();
    if (submitting || !current) {
      setSession(current);
      return;
    }
    const problem = checkFile(file);
    setFileError(problem);
    setSubmitError(null);
    if (problem || !file) return;

    setSubmitting(true);
    try {
      const form = new FormData();
      form.append("job_id", jobId);
      form.append("resume", file);
      const response = await fetch("/public/apply", {
        method: "POST",
        headers: { Authorization: `Bearer ${current.token}` },
        body: form,
      });
      if (response.status === 201) {
        setSent(true);
        return;
      }
      if (response.status === 401) {
        clearCandidateSession();
        setSession(null);
        setSubmitError("Your session has expired. Please sign in again to apply.");
        return;
      }
      setSubmitError(applyErrorMessage(response.status));
    } catch {
      setSubmitError("Could not reach the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ minHeight: "100vh", padding: "32px 16px", display: "flex", justifyContent: "center" }}>
      <div style={{ width: "100%", maxWidth: "640px", display: "flex", flexDirection: "column", gap: "24px" }}>
        <CandidateHeader nextPath={applyPath} />

        {state === "loading" && (
          <div className="card" role="status" aria-live="polite" style={{ color: "var(--color-text-muted)" }}>
            Loading job…
          </div>
        )}

        {state === "not-found" && (
          <div className="card" style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <h1 style={{ fontSize: "1.75rem" }}>Job not found</h1>
            <p style={{ color: "var(--color-text-muted)" }}>
              This job link may be wrong or the job may have been removed.
            </p>
            <div>
              <Link href="/careers" className="btn-secondary">
                See open jobs
              </Link>
            </div>
          </div>
        )}

        {state === "error" && (
          <div className="card" role="alert" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <h1 style={{ fontSize: "1.75rem" }}>Something went wrong</h1>
            <p style={{ color: "var(--color-text-muted)" }}>We could not load this job.</p>
            <div>
              <button type="button" className="btn-primary" onClick={() => void load()}>
                Try again
              </button>
            </div>
          </div>
        )}

        {state === "ready" && job && (
          <>
            <section className="card" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <h1 style={{ fontSize: "2.25rem", lineHeight: "2.5rem", fontWeight: 600, overflowWrap: "anywhere" }}>
                {job.title}
              </h1>
              {job.status === "closed" && (
                <p style={{ color: "var(--stage-rejected)", fontWeight: 500 }}>
                  This job is closed and no longer accepting applications.
                </p>
              )}
              {job.description ? (
                <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: "var(--color-text-primary)" }}>
                  {job.description}
                </p>
              ) : (
                <p style={{ color: "var(--color-text-muted)" }}>No description provided.</p>
              )}
            </section>

            {sent ? (
              <section className="card" role="status" aria-live="polite" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <span className="status-pill status-open" style={{ alignSelf: "flex-start" }}>
                  <span className="status-dot" aria-hidden="true" />
                  Application sent
                </span>
                <h2 style={{ fontSize: "1.6rem", lineHeight: "2rem", fontWeight: 600 }}>
                  Thanks! Your application for {job.title} was received.
                </h2>
                <p style={{ color: "var(--color-text-muted)", fontSize: "0.9375rem" }}>
                  You can track its stage anytime under My applications, or keep browsing open roles.
                </p>
                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                  <Link href="/candidate/applications" className="btn-primary">
                    My applications
                  </Link>
                  <Link href="/careers" className="btn-secondary">
                    See other open jobs
                  </Link>
                </div>
              </section>
            ) : job.status === "closed" ? null : !sessionChecked ? null : alreadyStage ? (
              <section className="card" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <span
                  className="status-pill"
                  style={{
                    alignSelf: "flex-start",
                    backgroundColor: `var(--stage-${alreadyStage}, var(--stage-applied))`,
                    color: "var(--color-text-inverse)",
                    textTransform: "capitalize",
                  }}
                >
                  Already applied · {alreadyStage === "rejected" ? "Not selected" : alreadyStage}
                </span>
                <h2 style={{ fontSize: "1.6rem", lineHeight: "2rem", fontWeight: 600 }}>
                  You have already applied to this role
                </h2>
                <p style={{ color: "var(--color-text-muted)", fontSize: "0.9375rem" }}>
                  You can check your current status under My applications or browse other open roles.
                </p>
                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                  <Link href="/candidate/applications" className="btn-primary">
                    My applications
                  </Link>
                  <Link href="/careers" className="btn-secondary">
                    See other open jobs
                  </Link>
                </div>
              </section>
            ) : !session ? (
              <section className="card" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <h2 style={{ fontSize: "1.75rem", lineHeight: "2rem", fontWeight: 600 }}>Apply for this job</h2>
                {submitError && (
                  <div role="alert" style={{ color: "var(--stage-rejected)", fontSize: "0.875rem" }}>
                    {submitError}
                  </div>
                )}
                <p style={{ color: "var(--color-text-muted)" }}>
                  Sign in or create an account to apply with your PDF resume.
                </p>
                <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                  <Link href={`/candidate/signup${nextQuery}`} className="btn-primary">
                    Create account
                  </Link>
                  <Link href={`/candidate/login${nextQuery}`} className="btn-secondary">
                    Sign in
                  </Link>
                </div>
              </section>
            ) : (
              <form
                className="card"
                onSubmit={submit}
                noValidate
                style={{ display: "flex", flexDirection: "column", gap: "16px" }}
              >
                <h2 style={{ fontSize: "1.75rem", lineHeight: "2rem", fontWeight: 600 }}>Apply for this job</h2>
                <p style={{ color: "var(--color-text-muted)", fontSize: "0.875rem", overflowWrap: "anywhere" }}>
                  Applying as {session.name} ({session.email})
                </p>

                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <label htmlFor="apply-resume" style={{ fontSize: "0.8125rem", fontWeight: 500, color: "var(--color-text-muted)" }}>
                    Resume (PDF, up to 4 MB)
                  </label>
                  <div
                    className={`upload-dropzone${dragActive ? " upload-dropzone-active" : ""}`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (!submitting) setDragActive(true);
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragActive(false);
                      if (submitting) return;
                      const chosen = e.dataTransfer.files?.[0] ?? null;
                      if (fileInputRef.current) fileInputRef.current.value = "";
                      setFile(chosen);
                      setFileError(chosen ? checkFile(chosen) : null);
                      setSubmitError(null);
                    }}
                  >
                    <input
                      ref={fileInputRef}
                      id="apply-resume"
                      type="file"
                      accept="application/pdf,.pdf"
                      className="upload-dropzone-input"
                      disabled={submitting}
                      onChange={(event) => {
                        const chosen = event.target.files?.[0] ?? null;
                        setFile(chosen);
                        setFileError(chosen ? checkFile(chosen) : null);
                        setSubmitError(null);
                      }}
                      aria-invalid={fileError ? true : undefined}
                      aria-describedby={fileError ? "apply-resume-error" : undefined}
                    />
                    <span style={{ fontWeight: 500, color: "var(--color-primary)" }}>
                      {file ? "Drop a different PDF or click to replace" : "Click to choose a PDF or drag it here"}
                    </span>
                    <span style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>
                      Selectable text PDF · Max 4 MB
                    </span>
                  </div>
                  {file && !fileError && (
                    <div className="upload-file-chip">
                      <span style={{ overflowWrap: "anywhere" }}>
                        <strong>{file.name}</strong> ({formatSize(file.size)})
                      </span>
                      <button
                        type="button"
                        className="btn-ghost"
                        disabled={submitting}
                        onClick={() => {
                          setFile(null);
                          setFileError(null);
                          if (fileInputRef.current) fileInputRef.current.value = "";
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  )}
                  {fileError && (
                    <span id="apply-resume-error" role="alert" style={{ color: "var(--stage-rejected)", fontSize: "0.8125rem" }}>
                      {fileError}
                    </span>
                  )}
                </div>

                {submitError && (
                  <div role="alert" style={{ color: "var(--stage-rejected)", fontSize: "0.875rem" }}>
                    {submitError}
                  </div>
                )}

                <div>
                  <button type="submit" className="btn-primary" disabled={submitting}>
                    {submitting ? "Sending…" : "Send application"}
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
