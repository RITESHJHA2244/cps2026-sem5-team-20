"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "../../src/lib/auth-context";
import { saveCandidateSession } from "../../src/lib/candidate-session";
import { useToast } from "../../src/lib/toast-context";

export default function LoginPage() {
  const [roleMode, setRoleMode] = useState<"recruiter" | "candidate">("recruiter");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const router = useRouter();
  const { login, token, isLoading } = useAuth();
  const { showToast } = useToast();
  const emailInputRef = useRef<HTMLInputElement>(null);

  // Someone who is already signed in has no use for the form.
  useEffect(() => {
    if (!isLoading && token) {
      router.replace("/jobs");
    }
  }, [isLoading, token, router]);

  const handleRetry = () => {
    setError(null);
    setPassword("");
    emailInputRef.current?.focus();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Empty state validation check
    if (!email.trim() || !password.trim()) {
      setError("Please fill in both email and password to sign in.");
      return;
    }

    setIsSubmitting(true);

    try {
      const endpoint = roleMode === "recruiter" ? "/auth/login" : "/public/candidates/login";
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (response.status === 401) {
          setError("Email or password is incorrect");
          showToast("Email or password is incorrect", "error");
        } else {
          setError("Something went wrong on our side. Please try again.");
          showToast("Something went wrong on our side. Please try again.", "error");
        }
        setIsSubmitting(false);
        return;
      }

      const token = data.token as string | undefined;
      if (token) {
        if (roleMode === "recruiter") {
          login(token, email.trim());
          showToast("Signed in successfully", "success");
          router.push("/jobs");
        } else {
          const cand = (data.candidate ?? {}) as { name?: string; email?: string };
          saveCandidateSession({
            token,
            name: cand.name || email.trim(),
            email: cand.email || email.trim(),
          });
          showToast("Signed in successfully", "success");
          router.push("/candidate/applications");
        }
      } else {
        setError("Something went wrong on our side. Please try again.");
        showToast("Something went wrong on our side. Please try again.", "error");
        setIsSubmitting(false);
      }
    } catch {
      setError("Network error. Please try again.");
      showToast("Network error. Please try again.", "error");
      setIsSubmitting(false);
    }
  };

  // Don't flash the form while the saved session is read, or while redirecting away.
  if (isLoading || token) {
    return null;
  }

  return (
    <div className="auth-split">
      <aside className="auth-brand-panel">
        <div className="auth-brand-logo">
          <span>HireFlow</span>
          <span className="auth-brand-dot" aria-hidden="true" />
        </div>
        <h1 className="auth-brand-headline">Hire with clarity, not noise.</h1>
        <p className="auth-brand-copy">
          Review candidates across every stage, read evidence-backed AI rankings, and keep your team aligned in one calm workspace.
        </p>
        <ul className="auth-brand-list">
          <li>AI-ranked shortlists with direct resume quotes</li>
          <li>Drag-and-drop pipeline across all six stages</li>
          <li>Strict company isolation for every recruiter</li>
        </ul>
      </aside>
      <div className="auth-form-panel">
        <div
          className="card"
          style={{
            width: "100%",
            maxWidth: "420px",
            padding: "40px 32px",
            backgroundColor: "var(--color-card, #FFFFFF)",
            borderRadius: "var(--radius-card, 8px)",
            border: "1px solid var(--color-border-subtle, #E6E4D8)",
            boxShadow: "0 4px 16px -2px rgba(11, 79, 67, 0.05)",
          }}
        >
        {/* Brand Header */}
        <div style={{ textAlign: "center", marginBottom: "28px" }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              marginBottom: "12px",
            }}
          >
            <span
              style={{
                fontFamily: "'EB Garamond', Georgia, serif",
                fontSize: "2.25rem",
                fontWeight: 600,
                color: "var(--color-text-primary, #1C1C1C)",
                letterSpacing: "-0.015em",
              }}
            >
              HireFlow
            </span>
            <span
              style={{
                width: "9px",
                height: "9px",
                borderRadius: "50%",
                backgroundColor: "var(--color-primary, #0B4F43)",
              }}
            />
          </div>
          <div
            className="tab-switch"
            role="tablist"
            aria-label="Choose account type"
            style={{ marginBottom: "16px", width: "100%", justifyContent: "center" }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={roleMode === "recruiter"}
              className={roleMode === "recruiter" ? "tab active" : "tab"}
              style={{ flex: 1 }}
              onClick={() => {
                setRoleMode("recruiter");
                setError(null);
              }}
            >
              Recruiter
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={roleMode === "candidate"}
              className={roleMode === "candidate" ? "tab active" : "tab"}
              style={{ flex: 1 }}
              onClick={() => {
                setRoleMode("candidate");
                setError(null);
              }}
            >
              Candidate
            </button>
          </div>
          <h2
            style={{
              fontSize: "1.25rem",
              fontWeight: 500,
              color: "var(--color-text-primary, #1C1C1C)",
              marginBottom: "6px",
            }}
          >
            {roleMode === "recruiter" ? "Recruiter Sign in" : "Candidate Sign in"}
          </h2>
          <p style={{ fontSize: "0.875rem", color: "var(--color-text-muted, #6B6B6B)" }}>
            {roleMode === "recruiter"
              ? "Enter your credentials to manage candidate pipelines"
              : "Sign in to view your applications or apply for open roles"}
          </p>
        </div>

        {/* Error State with Retry Mechanism */}
        {error && (
          <div
            role="alert"
            style={{
              backgroundColor: "rgba(180, 71, 60, 0.08)",
              border: "1px solid var(--stage-rejected, #B4473C)",
              color: "var(--stage-rejected, #B4473C)",
              padding: "12px 14px",
              borderRadius: "var(--radius-card, 8px)",
              fontSize: "0.875rem",
              marginBottom: "20px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "8px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span style={{ fontWeight: "bold" }}>!</span>
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={handleRetry}
              style={{
                backgroundColor: "transparent",
                border: "1px solid var(--stage-rejected, #B4473C)",
                color: "var(--stage-rejected, #B4473C)",
                borderRadius: "var(--radius-card, 8px)",
                padding: "2px 8px",
                fontSize: "0.75rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Try again
            </button>
          </div>
        )}

        {/* Sign In Form */}
        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div>
            <label
              htmlFor="email"
              style={{
                display: "block",
                fontSize: "0.8125rem",
                fontWeight: 500,
                color: "var(--color-text-primary, #1C1C1C)",
                marginBottom: "6px",
              }}
            >
              Email
            </label>
            <input
              ref={emailInputRef}
              id="email"
              type="email"
              required
              className="input-field"
              placeholder={roleMode === "recruiter" ? "recruiter1@northwind.test" : "candidate@example.test"}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isSubmitting}
            />
          </div>

          <div>
            <label
              htmlFor="password"
              style={{
                display: "block",
                fontSize: "0.8125rem",
                fontWeight: 500,
                color: "var(--color-text-primary, #1C1C1C)",
                marginBottom: "6px",
              }}
            >
              Password
            </label>
            <div className="password-wrap">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                className="input-field"
                placeholder="••••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isSubmitting}
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          {/* Submit Button with Loading State */}
          <button
            type="submit"
            className="btn-primary"
            disabled={isSubmitting}
            style={{
              width: "100%",
              marginTop: "8px",
              padding: "12px",
              fontSize: "0.9375rem",
              opacity: isSubmitting ? 0.75 : 1,
              cursor: isSubmitting ? "not-allowed" : "pointer",
            }}
          >
            {isSubmitting ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <p style={{ marginTop: "20px", textAlign: "center", fontSize: "0.875rem", color: "var(--color-text-muted, #6B6B6B)" }}>
          {roleMode === "recruiter" ? (
            <>
              Looking for a job?{" "}
              <Link href="/careers" style={{ color: "var(--color-primary)", fontWeight: 500 }}>
                See open roles
              </Link>
            </>
          ) : (
            <>
              New here?{" "}
              <Link href="/candidate/signup" style={{ color: "var(--color-primary)", fontWeight: 500 }}>
                Create candidate account
              </Link>
              {" · "}
              <Link href="/careers" style={{ color: "var(--color-primary)", fontWeight: 500 }}>
                Open roles
              </Link>
            </>
          )}
        </p>

        <div
          style={{
            marginTop: "24px",
            paddingTop: "16px",
            borderTop: "1px solid var(--color-border-subtle, #E6E4D8)",
            textAlign: "center",
            fontSize: "0.75rem",
            color: "var(--color-text-muted, #6B6B6B)",
          }}
        >
          Protected by HireFlow recruiter workspace
        </div>
        </div>
      </div>
    </div>
  );
}
