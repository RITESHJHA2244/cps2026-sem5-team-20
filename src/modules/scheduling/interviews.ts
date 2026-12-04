import { pool } from "@cps-template/shared";

export interface Interview {
  id: string;
  company_id: string;
  application_id: string;
  slot_id: string;
  created_at: string;
}

export interface BookedInterview {
  id: string;
  application_id: string;
  slot_id: string;
  created_at: string;
}

export type BookInterviewResult =
  | { ok: true; interview: BookedInterview }
  | { ok: false; reason: "slot_not_found" | "slot_full" };

export async function listInterviewsForApplication(applicationId: string | null): Promise<Interview[]> {
  const result = await pool.query<Interview>(
    `SELECT id, company_id, application_id, slot_id, created_at
     FROM interviews WHERE application_id = $1 ORDER BY created_at`,
    [applicationId],
  );
  return result.rows;
}

// One query for a whole page of applications, so callers do not need one query each.
export async function listInterviewsForApplications(applicationIds: string[]): Promise<Interview[]> {
  if (applicationIds.length === 0) {
    return [];
  }
  const result = await pool.query<Interview>(
    `SELECT id, company_id, application_id, slot_id, created_at
     FROM interviews WHERE application_id = ANY($1::uuid[]) ORDER BY created_at`,
    [applicationIds],
  );
  return result.rows;
}

export async function bookInterview(applicationId: string, slotId: string): Promise<BookInterviewResult> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // FOR UPDATE makes bookings of the same slot wait for each other, so the
    // count below includes every booking that already went through.
    const slotResult = await client.query<{ company_id: string; capacity: number }>(
      "SELECT company_id, capacity FROM interview_slots WHERE id = $1 FOR UPDATE",
      [slotId],
    );
    const slot = slotResult.rows[0];
    if (!slot) {
      await client.query("ROLLBACK");
      return { ok: false, reason: "slot_not_found" };
    }

    const countResult = await client.query<{ count: string }>(
      "SELECT count(*) FROM interviews WHERE slot_id = $1",
      [slotId],
    );
    if (Number(countResult.rows[0].count) >= slot.capacity) {
      await client.query("ROLLBACK");
      return { ok: false, reason: "slot_full" };
    }

    const result = await client.query<BookedInterview>(
      `INSERT INTO interviews (company_id, application_id, slot_id)
       VALUES ($1, $2, $3)
       RETURNING id, application_id, slot_id, created_at`,
      [slot.company_id, applicationId, slotId],
    );
    await client.query("COMMIT");
    return { ok: true, interview: result.rows[0] };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
