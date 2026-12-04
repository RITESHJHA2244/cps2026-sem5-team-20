import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { signToken, verifyToken } from "@cps-template/shared";

// Candidates sign in with their own account (table candidate_accounts). Their
// token has role "candidate" and no company. proxy.ts refuses that role on
// /api/*, so a candidate token can never reach the recruiter endpoints.

export const CANDIDATE_ROLE = "candidate";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_NAME = 200;
const MAX_EMAIL = 254;
export const MIN_PASSWORD = 8;
const MAX_PASSWORD = 128;

export function hashCandidatePassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyCandidatePassword(password: string, stored: string): boolean {
  const [scheme, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "hex");
  const actual = scryptSync(password, salt, expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function isValidEmail(email: string): boolean {
  return email.length <= MAX_EMAIL && EMAIL_PATTERN.test(email);
}

export function isValidName(name: string): boolean {
  return name.trim().length > 0 && name.length <= MAX_NAME;
}

export function isValidPassword(password: string): boolean {
  return password.length >= MIN_PASSWORD && password.length <= MAX_PASSWORD;
}

export function signCandidateToken(candidateId: string): Promise<string> {
  return signToken({ sub: candidateId, company_id: "", role: CANDIDATE_ROLE });
}

export interface CandidateSession {
  id: string;
}

// Returns the signed-in candidate, or a ready 401 response.
export async function requireCandidate(
  request: Request,
): Promise<{ candidate: CandidateSession } | { response: NextResponse }> {
  const header = request.headers.get("authorization");
  const token = header?.startsWith("Bearer ") ? header.slice("Bearer ".length) : undefined;
  if (token) {
    try {
      const claims = await verifyToken(token);
      if (claims.role === CANDIDATE_ROLE) {
        return { candidate: { id: claims.sub } };
      }
    } catch {
      // fall through to the 401 below
    }
  }
  return {
    response: NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "sign in as a candidate to apply" } },
      { status: 401 },
    ),
  };
}
