// Shared shapes for applicant ranking (M3 Task 5C, #118).

export interface RankJob {
  id: string;
  companyId: string;
  title: string;
  description: string;
}

export interface RankApplicant {
  applicationId: string;
  candidateId: string;
  name: string;
  resumeText: string;
}

export interface RankedApplicant {
  applicationId: string;
  candidateId: string;
  name: string;
  // 0 to 100, higher is a better fit. The fallback ranker uses the same scale.
  score: number;
  // One short sentence explaining the score.
  reason: string;
  // Text copied verbatim from this applicant's own resume ("" only when the resume is empty).
  quote: string;
  method: "llm" | "similarity";
}

// The simple ranking from 5B (#117). Used when no LLM is configured or the LLM call fails.
export type FallbackRanker = (
  job: RankJob,
  applicants: RankApplicant[],
) => RankedApplicant[] | Promise<RankedApplicant[]>;

export interface ChatMessage {
  role: "system" | "user";
  content: string;
}

// Sends chat messages to an LLM and returns the raw text of its reply.
export type LlmCall = (messages: ChatMessage[]) => Promise<string>;

export interface RankingCache {
  get(job: RankJob, inputHash: string): Promise<RankedApplicant[] | null>;
  set(
    job: RankJob,
    inputHash: string,
    method: RankedApplicant["method"],
    result: RankedApplicant[],
    ttlSeconds: number | null,
  ): Promise<void>;
}
