import { pool } from "@cps-template/shared";
import type { RankedApplicant, RankingCache, RankJob } from "./types";

// Rankings live in Postgres, so every serverless instance shares them and an
// LLM call is made once per job and set of resumes.
export const postgresRankingCache: RankingCache = {
  async get(job: RankJob, inputHash: string): Promise<RankedApplicant[] | null> {
    const result = await pool.query<{ result: RankedApplicant[] }>(
      `SELECT result FROM ranking_cache
       WHERE job_id = $1 AND company_id = $2 AND input_hash = $3
         AND (expires_at IS NULL OR expires_at > now())`,
      [job.id, job.companyId, inputHash],
    );
    return result.rows[0]?.result ?? null;
  },

  async set(job, inputHash, method, ranking, ttlSeconds): Promise<void> {
    await pool.query(
      `INSERT INTO ranking_cache (job_id, company_id, input_hash, method, result, expires_at)
       VALUES ($1, $2, $3, $4, $5::jsonb,
               CASE WHEN $6::int IS NULL THEN NULL ELSE now() + make_interval(secs => $6::int) END)
       ON CONFLICT (job_id, input_hash) DO UPDATE
         SET method = EXCLUDED.method, result = EXCLUDED.result,
             created_at = now(), expires_at = EXCLUDED.expires_at`,
      [job.id, job.companyId, inputHash, method, JSON.stringify(ranking), ttlSeconds],
    );
    // Rankings for an older set of resumes are stale once a new one is stored.
    await pool.query("DELETE FROM ranking_cache WHERE job_id = $1 AND company_id = $2 AND input_hash <> $3", [
      job.id,
      job.companyId,
      inputHash,
    ]);
  },
};
