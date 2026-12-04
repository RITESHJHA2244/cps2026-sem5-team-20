// Public API of the ranking module (M3 Task 5C, #118). Other code imports only this file.
import { postgresRankingCache } from "./cache";
import { llmFromEnv } from "./groq";
import { rankApplicants } from "./rank";
import type { FallbackRanker, RankApplicant, RankedApplicant, RankJob } from "./types";

export { rankApplicants, rankingInputHash, DEFAULT_TOP_N } from "./rank";
export type { RankOptions } from "./rank";
export { llmFromEnv, groqLlm } from "./groq";
export { postgresRankingCache } from "./cache";
export { quoteIsFromResume, looksLikeInjection, bestMatchingSentence } from "./text";
export type {
  RankJob,
  RankApplicant,
  RankedApplicant,
  FallbackRanker,
  LlmCall,
  ChatMessage,
  RankingCache,
} from "./types";

// What the recruiter's job page calls: LLM ranking when GROQ_API_KEY is set,
// the simple ranking from 5B otherwise or when the LLM fails, cached in Postgres.
export async function rankJobApplicants(
  job: RankJob,
  applicants: RankApplicant[],
  fallback: FallbackRanker,
  topN?: number,
): Promise<RankedApplicant[]> {
  return rankApplicants(job, applicants, {
    llm: llmFromEnv(),
    fallback,
    cache: postgresRankingCache,
    topN,
    onLlmError: (error) => {
      console.warn(`ranking: LLM failed for job ${job.id}, using fallback: ${error instanceof Error ? error.message : "unknown error"}`);
    },
  });
}
