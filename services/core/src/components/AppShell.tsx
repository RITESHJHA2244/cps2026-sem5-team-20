"use client";

import React, { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "../lib/auth-context";
import { isPublicPath } from "../lib/public-paths";
import { usePageHeader } from "../lib/page-header-context";
import { useToast } from "../lib/toast-context";
import { BriefcaseIcon, UsersIcon } from "./NavIcons";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, token, isLoading, logout } = useAuth();
  const { header } = usePageHeader();
  const { showToast } = useToast();

  const isPublicPage = isPublicPath(pathname);

  useEffect(() => {
    if (!isLoading && !token && !isPublicPage) {
      router.replace("/login");
    }
  }, [isLoading, token, isPublicPage, router]);

  // If public page (e.g. login), render without sidebar/topbar shell
  if (isPublicPage) {
    return <main style={{ minHeight: "100vh" }}>{children}</main>;
  }

  // Show subtle loading screen while checking local storage auth
  if (isLoading || !token) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          height: "100vh",
          backgroundColor: "var(--color-page, #FEFDF0)",
          color: "var(--color-text-muted, #6B6B6B)",
          fontFamily: "'Inter', sans-serif",
          fontSize: "0.9375rem",
        }}
      >
        Loading workspace...
      </div>
    );
  }

  const handleSignOut = () => {
    logout();
    showToast("Signed out successfully", "success");
  };

  // Compute default title if page hasn't set one
  let activeTitle = header.title;
  if (activeTitle === "HireFlow") {
    if (pathname.startsWith("/jobs")) activeTitle = "Open Jobs";
    else if (pathname.startsWith("/candidates")) activeTitle = "Candidates";
    else if (pathname.startsWith("/applications")) activeTitle = "Application Pipeline";
  }

  const isJobsActive = pathname.startsWith("/jobs");
  const isCandidatesActive = pathname.startsWith("/candidates");

  return (
    <div className="shell">
      {/* Left Sidebar */}
      <aside className="shell-sidebar">
        {/* Brand & Company Section */}
        <div className="shell-brand">
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span
              style={{
                fontFamily: "'EB Garamond', Georgia, serif",
                fontSize: "1.5rem",
                fontWeight: 600,
                color: "var(--color-text-primary, #1C1C1C)",
                letterSpacing: "-0.01em",
              }}
            >
              HireFlow
            </span>
            <span
              style={{
                width: "8px",
                height: "8px",
                borderRadius: "50%",
                backgroundColor: "var(--color-primary, #0B4F43)",
                display: "inline-block",
              }}
            />
          </div>

          <div
            style={{
              marginTop: "8px",
              display: "inline-block",
              backgroundColor: "var(--color-surface-pill, #ECEADF)",
              padding: "2px 10px",
              borderRadius: "var(--radius-pill, 9999px)",
              fontSize: "0.75rem",
              fontWeight: 500,
              color: "var(--color-text-muted, #6B6B6B)",
            }}
          >
            {user?.companyName || "Acme Hiring"}
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="shell-nav">
          <Link href="/jobs" className={`shell-link${isJobsActive ? " is-active" : ""}`}>
            <BriefcaseIcon />
            <span>Jobs</span>
          </Link>

          <Link href="/candidates" className={`shell-link${isCandidatesActive ? " is-active" : ""}`}>
            <UsersIcon />
            <span>Candidates</span>
          </Link>
        </nav>

        {/* User Info & Sign Out Footer */}
        <div className="shell-user">
          <div
            style={{
              fontSize: "0.8125rem",
              color: "var(--color-text-primary, #1C1C1C)",
              fontWeight: 500,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              marginBottom: "8px",
            }}
            title={user?.email || ""}
          >
            {user?.email || "recruiter@hireflow.test"}
          </div>

          <button
            onClick={handleSignOut}
            type="button"
            className="btn-secondary shell-signout"
          >
            Sign out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="shell-content">
        {/* Top Bar */}
        <header className="shell-header">
          <h1
            style={{
              fontFamily: "'EB Garamond', Georgia, serif",
              fontSize: "1.75rem",
              fontWeight: 600,
              color: "var(--color-text-primary, #1C1C1C)",
              letterSpacing: "-0.015em",
            }}
          >
            {activeTitle}
          </h1>

          <div>
            {header.action ? (
              header.action
            ) : (
              <span className="shell-tagline" style={{ fontSize: "0.875rem", color: "var(--color-text-muted, #6B6B6B)" }}>
                HireFlow Recruiter Portal
              </span>
            )}
          </div>
        </header>

        {/* Page Content Body */}
        <main className="shell-main">
          {children}
        </main>
      </div>
    </div>
  );
}
