// Public API of the applicants module (M3 Task 5B, #117). Other code imports only this file.
export { listRankedApplicants } from "./jobApplicants";
export type { JobApplicantRanking } from "./jobApplicants";
export { similarityRanker } from "./similarity";
export type { RankJob, RankApplicant, RankedApplicant } from "./types";
