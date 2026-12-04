"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  clearCandidateSession,
  readCandidateSession,
  subscribeCandidateSession,
  type CandidateSession,
} from "../lib/candidate-session";

function userInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

// The top bar of the candidate pages: the brand, a link to the open jobs, and
// either sign-in links or the signed-in candidate with a sign-out button.
export function CandidateHeader({ nextPath }: { nextPath?: string }) {
  const pathname = usePathname();
  const [session, setSession] = useState<CandidateSession | null>(null);

  useEffect(() => {
    setSession(readCandidateSession());
    return subscribeCandidateSession(() => setSession(readCandidateSession()));
  }, []);

  const query = nextPath ? `?next=${encodeURIComponent(nextPath)}` : "";
  const onCareers = pathname === "/careers";
  const onMyApps = pathname === "/candidate/applications";

  return (
    <header className="candidate-header">
      <Link href="/careers" className="candidate-brand">
        <span className="font-serif">HireFlow</span>
        <span className="candidate-brand-dot" aria-hidden="true" />
        <span className="candidate-brand-tag">Careers</span>
      </Link>
      <nav aria-label="Candidate" className="candidate-nav">
        <Link href="/careers" className={`candidate-nav-link${onCareers ? " candidate-nav-link-active" : ""}`}>
          Open jobs
        </Link>
        {session && (
          <Link
            href="/candidate/applications"
            className={`candidate-nav-link${onMyApps ? " candidate-nav-link-active" : ""}`}
          >
            My applications
          </Link>
        )}
        {session ? (
          <div className="candidate-user-group">
            <span className="candidate-user-chip">
              <span className="app-avatar" aria-hidden="true">
                {userInitials(session.name)}
              </span>
              <span className="candidate-user-name">{session.name}</span>
            </span>
            <button
              type="button"
              className="btn-secondary btn-small"
              onClick={() => clearCandidateSession()}
            >
              Sign out
            </button>
          </div>
        ) : (
          <div className="candidate-user-group">
            <Link href={`/candidate/login${query}`} className="btn-secondary btn-small">
              Sign in
            </Link>
            <Link href={`/candidate/signup${query}`} className="btn-primary btn-small">
              Create account
            </Link>
          </div>
        )}
      </nav>
    </header>
  );
}
