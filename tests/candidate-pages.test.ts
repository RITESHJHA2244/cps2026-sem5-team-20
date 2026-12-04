import { describe, it, expect } from "vitest";
import { isPublicPath } from "../services/core/src/lib/public-paths";
import { safeNextPath } from "../services/core/src/lib/candidate-session";

describe("candidate pages are public", () => {
  it("opens the candidate pages without a recruiter session", () => {
    for (const path of ["/careers", "/candidate/login", "/candidate/signup", "/apply/abc", "/login"]) {
      expect(isPublicPath(path)).toBe(true);
    }
  });

  it("keeps the recruiter pages private", () => {
    for (const path of ["/jobs", "/candidates", "/applications/abc", "/jobs/abc/applications", "/"]) {
      expect(isPublicPath(path)).toBe(false);
    }
  });
});

describe("where a candidate goes after signing in", () => {
  it("allows the apply and careers pages of this site", () => {
    expect(safeNextPath("/careers")).toBe("/careers");
    const jobPath = "/apply/3f2c9a1e-5b7d-4c80-9e12-a4b6c8d0e2f1";
    expect(safeNextPath(jobPath)).toBe(jobPath);
  });

  it("falls back to the open jobs for anything else", () => {
    for (const next of [null, undefined, "", "https://evil.example", "//evil.example", "/\\evil.example", "/jobs", "/login", "/apply/abc", "/apply/../jobs", "/apply/%2e%2e/jobs", "/apply/3f2c9a1e-5b7d-4c80-9e12-a4b6c8d0e2f1/../../jobs"]) {
      expect(safeNextPath(next)).toBe("/careers");
    }
  });
});
