import { NextResponse } from "next/server";
import { pool } from "@cps-template/shared";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const result = await pool.query<{ name: string; value: boolean }>(
      "SELECT name, value FROM feature_flags",
    );
    const flags: Record<string, boolean> = {};
    for (const row of result.rows) {
      flags[row.name] = row.value;
    }
    return NextResponse.json(flags, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: { code: "INTERNAL", message: "failed to load flags" } },
      { status: 500 },
    );
  }
}

