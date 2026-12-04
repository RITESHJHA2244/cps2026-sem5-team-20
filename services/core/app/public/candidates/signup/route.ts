import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";
import {
  MIN_PASSWORD,
  hashCandidatePassword,
  isValidEmail,
  isValidName,
  isValidPassword,
  signCandidateToken,
} from "../../../../src/lib/candidate-auth";

interface SignupBody {
  name?: unknown;
  email?: unknown;
  password?: unknown;
}

function validation(message: string): NextResponse {
  return NextResponse.json({ error: { code: "VALIDATION", message } }, { status: 400 });
}

// Public, no token: a candidate creates an account so they can apply.
export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json().catch(() => ({}))) as SignupBody;
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!isValidName(name)) return validation("name is required");
  if (!isValidEmail(email)) return validation("a valid email is required");
  if (!isValidPassword(password)) {
    return validation(`password must be ${MIN_PASSWORD} to 128 characters`);
  }

  try {
    const result = await pool.query<{ id: string }>(
      `INSERT INTO candidate_accounts (name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id`,
      [name, email, hashCandidatePassword(password)],
    );
    const id = result.rows[0].id;
    const token = await signCandidateToken(id);
    return NextResponse.json({ token, candidate: { id, name, email } }, { status: 201 });
  } catch (error) {
    // 23505: unique_violation on the lower(email) index.
    if ((error as { code?: string }).code === "23505") {
      return NextResponse.json(
        { error: { code: "CONFLICT", message: "an account with this email already exists" } },
        { status: 409 },
      );
    }
    throw error;
  }
}
