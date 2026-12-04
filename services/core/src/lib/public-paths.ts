/**
 * Pages anyone can open without a recruiter session: the recruiter sign-in
 * page, the candidate pages (open jobs, candidate sign-up and sign-in) and the
 * public apply links (/apply/<jobId>). Everything else needs a recruiter session.
 * Shared by AppShell (to skip the shell and the sign-in redirect) and by the
 * auth context (so an expired session never pulls a visitor off a public page).
 */
export function isPublicPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return (
    pathname === "/login" ||
    pathname.startsWith("/public") ||
    pathname.startsWith("/apply/") ||
    pathname === "/careers" ||
    pathname.startsWith("/candidate/")
  );
}
