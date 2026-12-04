import { createHash } from "node:crypto";
import { parseRanking } from "./parse";
import { buildRankingMessages } from "./prompt";
import { bestMatchingSentence, looksLikeInjection, normalizeText, quoteIsFromResume } from "./text";
import type { FallbackRanker, LlmCall, RankApplicant, RankedApplicant, RankingCache, RankJob } from "./types";

export const DEFAULT_TOP_N = 10;
// The LLM re-ranks the fallback's best distinct resumes only, so one request fits
// free-tier token limits however many people apply. The rest keep their
// fallback order below them.
export const DEFAULT_LLM_MAX_APPLICANTS = 15;
// A fallback result is cached briefly, so a rate-limited LLM is retried later
// instead of on every page load.
export const DEFAULT_FALLBACK_TTL_SECONDS = 600;

export interface RankOptions {
  llm: LlmCall | null;
  fallback: FallbackRanker;
  cache?: RankingCache;
  topN?: number;
  llmMaxApplicants?: number;
  fallbackTtlSeconds?: number;
  onLlmError?: (error: unknown) => void;
}

// Changes whenever the job text or the set of applications (or a resume) changes,
// so a new applicant triggers a fresh ranking and nothing else does.
export function rankingInputHash(job: RankJob, applicants: RankApplicant[]): string {
  const resumes = applicants
    .map((a) => `${a.applicationId}:${createHash("sha256").update(a.resumeText).digest("hex")}`)
    .sort();
  return createHash("sha256")
    .update(JSON.stringify({ job: [job.id, job.title, job.description], resumes }))
    .digest("hex");
}

function byScore(a: RankedApplicant, b: RankedApplicant): number {
  return b.score - a.score;
}

async function rankWithLlm(
  job: RankJob,
  applicants: RankApplicant[],
  fallbackResult: RankedApplicant[],
  llm: LlmCall,
  llmMaxApplicants: number,
): Promise<RankedApplicant[]> {
  const byId = new Map(applicants.map((a) => [a.applicationId, a]));

  // Applicants with the same resume text are one resume to the LLM. Without this,
  // copies of one resume can fill the whole shortlist and hide everyone else.
  // Groups keep the fallback's order, best first.
  const groups = new Map<string, RankApplicant[]>();
  for (const entry of fallbackResult) {
    const applicant = byId.get(entry.applicationId);
    if (!applicant) {
      continue;
    }
    const key = normalizeText(applicant.resumeText).toLowerCase();
    const group = groups.get(key);
    if (group) {
      group.push(applicant);
    } else {
      groups.set(key, [applicant]);
    }
  }
  const shortlistGroups = [...groups.values()].slice(0, llmMaxApplicants);
  const shortlist = shortlistGroups.map((group) => group[0]);

  const entries = parseRanking(await llm(buildRankingMessages(job, shortlist)), shortlist.length);
  const fallbackById = new Map(fallbackResult.map((r) => [r.applicationId, r]));
  const jobText = `${job.title} ${job.description}`;

  const ranked: RankedApplicant[] = entries.flatMap((entry) => {
    const representative = shortlist[entry.index];
    const flagged = looksLikeInjection(representative.resumeText);
    const quote =
      quoteIsFromResume(entry.quote, representative.resumeText) && !looksLikeInjection(entry.quote)
        ? entry.quote.trim()
        : bestMatchingSentence(representative.resumeText, jobText);
    const reason = flagged
      ? "Scored on resume evidence only; this resume contains text addressed to the ranking system."
      : entry.reason || "Relevant experience in the quoted resume text.";

    // Every copy of this resume gets the same result.
    return shortlistGroups[entry.index].map((applicant): RankedApplicant => {
      const fallbackScore = fallbackById.get(applicant.applicationId)?.score ?? 0;
      return {
        applicationId: applicant.applicationId,
        candidateId: applicant.candidateId,
        name: applicant.name,
        // A resume that talks to the ranker never scores above what its plain text earns.
        score: flagged ? Math.min(entry.score, fallbackScore) : entry.score,
        reason,
        quote,
        method: "llm",
      };
    });
  });

  // Anyone the LLM left out keeps their fallback entry.
  const rankedIds = new Set(ranked.map((r) => r.applicationId));
  const shortlistIds = new Set(shortlistGroups.flat().map((a) => a.applicationId));
  const missing = fallbackResult.filter((r) => shortlistIds.has(r.applicationId) && !rankedIds.has(r.applicationId));
  const rest = fallbackResult.filter((r) => !shortlistIds.has(r.applicationId));

  return [...[...ranked, ...missing].sort(byScore), ...rest];
}

export async function rankApplicants(
  job: RankJob,
  applicants: RankApplicant[],
  options: RankOptions,
): Promise<RankedApplicant[]> {
  const topN = options.topN ?? DEFAULT_TOP_N;
  if (applicants.length === 0) {
    return [];
  }

  const inputHash = rankingInputHash(job, applicants);
  const cached = await options.cache?.get(job, inputHash).catch(() => null);
  if (cached) {
    return cached.slice(0, topN);
  }

  const fallbackResult = [...(await options.fallback(job, applicants))].sort(byScore);

  let result = fallbackResult;
  if (options.llm) {
    try {
      result = await rankWithLlm(
        job,
        applicants,
        fallbackResult,
        options.llm,
        options.llmMaxApplicants ?? DEFAULT_LLM_MAX_APPLICANTS,
      );
    } catch (error) {
      options.onLlmError?.(error);
      result = fallbackResult;
    }
  }

  const method = result === fallbackResult ? "similarity" : "llm";
  const ttl = method === "llm" ? null : (options.fallbackTtlSeconds ?? DEFAULT_FALLBACK_TTL_SECONDS);
  await options.cache?.set(job, inputHash, method, result, ttl).catch(() => undefined);

  return result.slice(0, topN);
}
