// Shapes for the simple applicant ranking (M3 Task 5B, #117).
//
// They match RankJob, RankApplicant, RankedApplicant and FallbackRanker from the
// LLM ranking module (Task 5C, #118), so `similarityRanker` can be passed to it as
// the fallback without any conversion.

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
  // 0 to 100, higher is a better fit.
  score: number;
  // One short sentence explaining the score.
  reason: string;
  // Text copied word for word from this applicant's own resume ("" only when the resume is empty).
  quote: string;
  method: "similarity";
}
