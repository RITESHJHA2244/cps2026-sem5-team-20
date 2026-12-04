import { pool } from "@cps-template/shared";
import { rankJobApplicants } from "../ranking/index";
import { similarityRanker } from "./similarity";
import type { RankApplicant, RankedApplicant } from "./types";

export interface JobApplicantRanking extends Omit<RankedApplicant, "method"> {
  // "llm" when the LLM ranking (5C) answered, "similarity" when 5B's ranking was used.
  method: "llm" | "similarity";
  // 1 for the best applicant of the whole job, whatever page this row is on.
  rank: number;
  email: string;
  stage: string;
}

interface JobRow {
  id: string;
  title: string;
  description: string | null;
}

interface ApplicantRow {
  application_id: string;
  candidate_id: string;
  name: string;
  email: string;
  stage: string;
  resume_text: string | null;
}

// The applicants of one job, best match first. Returns null when the job does not
// exist in the caller's company, so another company's job id looks like any missing id.
export async function listRankedApplicants(
  companyId: string | null,
  jobId: string,
  limit: number,
  offset: number,
): Promise<JobApplicantRanking[] | null> {
  const jobResult = await pool.query<JobRow>(
    "SELECT id, title, description FROM jobs WHERE id = $1 AND company_id = $2",
    [jobId, companyId],
  );
  const job = jobResult.rows[0];
  if (!job || companyId === null) {
    return null;
  }

  // Both tables are filtered by company_id, so a row from another company can never get in.
  const applicantResult = await pool.query<ApplicantRow>(
    `SELECT a.id AS application_id, c.id AS candidate_id, c.name, c.email, a.stage, c.resume_text
     FROM applications a
     JOIN candidates c ON c.id = a.candidate_id AND c.company_id = a.company_id
     WHERE a.job_id = $1 AND a.company_id = $2
     ORDER BY a.created_at, a.id`,
    [jobId, companyId],
  );

  const applicants: RankApplicant[] = applicantResult.rows.map((row) => ({
    applicationId: row.application_id,
    candidateId: row.candidate_id,
    name: row.name,
    resumeText: row.resume_text ?? "",
  }));
  const detailsByApplication = new Map(applicantResult.rows.map((row) => [row.application_id, row]));

  // LLM ranking (5C) when GROQ_API_KEY is set, with the similarity ranking (5B) as the
  // fallback. Every applicant comes back; the LLM re-ranks only the best few.
  const ranked = await rankJobApplicants(
    { id: job.id, companyId, title: job.title, description: job.description ?? "" },
    applicants,
    similarityRanker,
    applicants.length,
  );

  return ranked.slice(offset, offset + limit).map((item, index) => {
    const details = detailsByApplication.get(item.applicationId);
    return {
      ...item,
      rank: offset + index + 1,
      email: details?.email ?? "",
      stage: details?.stage ?? "applied",
    };
  });
}
