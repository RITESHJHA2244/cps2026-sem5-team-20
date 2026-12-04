"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { usePageHeader } from "../src/lib/page-header-context";

export default function NotFound() {
  const { setHeader } = usePageHeader();

  useEffect(() => {
    setHeader({ title: "Page not found" });
    // Reset on leave, so the next page doesn't inherit this title.
    return () => setHeader({ title: "HireFlow" });
  }, [setHeader]);

  return (
    <div className="card" role="alert" style={{ display: "flex", flexDirection: "column", gap: "12px", alignItems: "flex-start" }}>
      <h2 style={{ fontSize: "1.5rem", fontWeight: 500 }}>This page doesn&apos;t exist</h2>
      <p style={{ color: "var(--color-text-muted)", fontSize: "0.9375rem" }}>
        The link may be wrong or out of date. Head back to your jobs or candidates.
      </p>
      <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
        <Link href="/jobs" className="btn-primary">
          Back to jobs
        </Link>
        <Link href="/candidates" className="btn-secondary">
          Candidates
        </Link>
      </div>
    </div>
  );
}
