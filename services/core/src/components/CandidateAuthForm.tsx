"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CandidateHeader } from "./CandidateHeader";
import { safeNextPath, saveCandidateSession } from "../lib/candidate-session";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;
const MAX_PASSWORD = 128;

interface FieldErrors {
  name?: string;
  email?: string;
  password?: string;
}

interface AuthResponse {
  token?: string;
  candidate?: { name?: string; email?: string };
}

// Sign-up and sign-in share one form: sign-up also asks for a name.
export function CandidateAuthForm({ mode }: { mode: "signup" | "login" }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next");
  const nextForLinks = next ? safeNextPath(next, "") : "";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isSignup = mode === "signup";

  function validate(): FieldErrors {
    const found: FieldErrors = {};
    if (isSignup && name.trim().length === 0) {
      found.name = "Please enter your name.";
    }
    if (email.trim().length === 0) {
      found.email = "Please enter your email.";
    } else if (!EMAIL_PATTERN.test(email.trim())) {
      found.email = "Please enter a valid email address.";
    }
    if (password.length === 0) {
      found.password = "Please enter your password.";
    } else if (isSignup && password.length < MIN_PASSWORD) {
      found.password = `Use at least ${MIN_PASSWORD} characters.`;
    } else if (password.length > MAX_PASSWORD) {
      found.password = `Use at most ${MAX_PASSWORD} characters.`;
    }
    return found;
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const found = validate();
    setErrors(found);
    setSubmitError(null);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      const response = await fetch(`/public/candidates/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isSignup
            ? { name: name.trim(), email: email.trim(), password }
            : { email: email.trim(), password },
        ),
      });
      const data = (await response.json().catch(() => null)) as AuthResponse | null;
      if (response.ok && data?.token) {
        saveCandidateSession({
          token: data.token,
          name: data.candidate?.name ?? name.trim(),
          email: data.candidate?.email ?? email.trim(),
        });
        router.replace(safeNextPath(next));
        return;
      }
      if (response.status === 401) {
        setSubmitError("Email or password is incorrect.");
      } else if (response.status === 409) {
        setSubmitError("An account with this email already exists. Try signing in.");
      } else {
        setSubmitError(
          response.status === 400
            ? "Please check your details: a valid email and a password of 8 to 128 characters."
            : "Something went wrong. Please try again.",
        );
      }
    } catch {
      setSubmitError("Could not reach the server. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const otherHref = `${isSignup ? "/candidate/login" : "/candidate/signup"}${
    nextForLinks ? `?next=${encodeURIComponent(nextForLinks)}` : ""
  }`;

  return (
    <div style={{ minHeight: "100vh", padding: "32px 16px", display: "flex", justifyContent: "center" }}>
      <div style={{ width: "100%", maxWidth: "440px", display: "flex", flexDirection: "column", gap: "24px" }}>
        <CandidateHeader nextPath={nextForLinks || undefined} />

        <form className="card" onSubmit={submit} noValidate style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <h1 style={{ fontSize: "1.75rem", lineHeight: "2rem", fontWeight: 600 }}>
            {isSignup ? "Create your account" : "Candidate sign in"}
          </h1>
          <p style={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}>
            {isSignup
              ? "You need an account to apply for a job."
              : "Sign in to apply for a job."}
          </p>

          {isSignup && (
            <Field id="cand-name" label="Name" error={errors.name}>
              <input
                id="cand-name"
                className="input-field"
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoComplete="name"
                disabled={submitting}
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={errors.name ? "cand-name-error" : undefined}
              />
            </Field>
          )}

          <Field id="cand-email" label="Email" error={errors.email}>
            <input
              id="cand-email"
              type="email"
              className="input-field"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              disabled={submitting}
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={errors.email ? "cand-email-error" : undefined}
            />
          </Field>

          <Field id="cand-password" label="Password" error={errors.password}>
            <div className="password-wrap">
              <input
                id="cand-password"
                type={showPassword ? "text" : "password"}
                className="input-field"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={isSignup ? "new-password" : "current-password"}
                disabled={submitting}
                aria-invalid={errors.password ? true : undefined}
                aria-describedby={errors.password ? "cand-password-error" : undefined}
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
          </Field>

          {submitError && (
            <div role="alert" style={{ color: "var(--stage-rejected)", fontSize: "0.875rem" }}>
              {submitError}
            </div>
          )}

          <div>
            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? (isSignup ? "Creating account…" : "Signing in…") : isSignup ? "Create account" : "Sign in"}
            </button>
          </div>

          <p style={{ color: "var(--color-text-muted)", fontSize: "0.875rem" }}>
            {isSignup ? "Already have an account? " : "New here? "}
            <Link href={otherHref} style={{ color: "var(--color-primary)", fontWeight: 500 }}>
              {isSignup ? "Sign in" : "Create an account"}
            </Link>
          </p>
          <p style={{ color: "var(--color-text-muted)", fontSize: "0.8125rem", borderTop: "1px solid var(--color-border-subtle)", paddingTop: "12px" }}>
            Are you a recruiter?{" "}
            <Link href="/login" style={{ color: "var(--color-primary)", fontWeight: 500 }}>
              Sign in to workspace →
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
      <label htmlFor={id} style={{ fontSize: "0.8125rem", color: "var(--color-text-muted)" }}>
        {label}
      </label>
      {children}
      {error && (
        <span id={`${id}-error`} role="alert" style={{ color: "var(--stage-rejected)", fontSize: "0.8125rem" }}>
          {error}
        </span>
      )}
    </div>
  );
}
