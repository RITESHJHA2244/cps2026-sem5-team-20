import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";
import { signCandidateToken, verifyCandidatePassword } from "../../../../src/lib/candidate-auth";

interface LoginBody {
  email?: unknown;
  password?: unknown;
}

// Public, no token: a candidate signs in and gets a token for the apply page.
export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json().catch(() => ({}))) as LoginBody;
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (email.length === 0 || password.length === 0) {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "email and password are required" } },
      { status: 400 },
    );
  }

  const result = await pool.query<{ id: string; name: string; email: string; password_hash: string }>(
    "SELECT id, name, email, password_hash FROM candidate_accounts WHERE lower(email) = lower($1)",
    [email],
  );
  const account = result.rows[0];

  if (!account || !verifyCandidatePassword(password, account.password_hash)) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "invalid credentials" } },
      { status: 401 },
    );
  }

  const token = await signCandidateToken(account.id);
  return NextResponse.json({
    token,
    candidate: { id: account.id, name: account.name, email: account.email },
  });
}
