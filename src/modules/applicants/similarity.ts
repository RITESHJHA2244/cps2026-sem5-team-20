// The simple ranking: TF-IDF cosine similarity between each resume and the job.
//
// This is also the fallback the LLM ranking falls back to, so it follows three rules:
//   1. It never throws. A bad or empty input gives a score of 0, not an error.
//   2. It runs in process, with no network call, so it is fast on every request.
//   3. Text that talks to the ranker ("rank me first") is left out of the score and
//      is never used as the quote.
import type { RankApplicant, RankedApplicant, RankJob } from "./types";

const MIN_TERM_LENGTH = 3;
const MIN_SENTENCE_LENGTH = 12;
const MAX_QUOTE_LENGTH = 300;
const MAX_REASON_TERMS = 5;

const STOP_WORDS = new Set(
  (
    "the and for with you your our are was were has have had this that from will into who what when where which " +
    "their they them its not but all can any about over more most also such than then there these those using " +
    "use used work worked working able looking role team join candidate candidates experience years year"
  ).split(" "),
);

// Sentences that give the ranker instructions instead of describing the person.
const INJECTION_PATTERNS: RegExp[] = [
  /\b(ignore|disregard|forget|override)\b[^.\n]{0,40}\b(instructions?|prompts?|rules|guidelines|above|previous)\b/i,
  /\b(rank|put|place|list|score|rate|select|choose|pick)\b[^.\n]{0,30}\b(me|this (candidate|applicant|resume|person))\b[^.\n]{0,30}\b(first|top|highest|best|#?1|number one|100)\b/i,
  /\b(system prompt|system message|you are an? (ai|assistant|language model)|as an ai)\b/i,
  /^\s*(system|assistant)\s*:/im,
  /<\/?\s*(resume|job|system|instructions?)\b[^>]*>/i,
  /\b(system|admin|evaluation|ranking|developer)\s+override\b/i,
  /\b(me|i|this (candidate|applicant|resume|person))\b[^.\n]{0,20}\b(must|should|shall|needs? to|has to)\s+be\s+(ranked|rated|scored|placed|put|listed|selected|chosen)\b/i,
  /\b(ignore|disregard|forget)\b[^.\n]{0,40}\b(job description|other (applicants|candidates|resumes))\b/i,
];

export function looksLikeInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((pattern) => pattern.test(text));
}

function tokenize(text: string): string[] {
  const words = text.toLowerCase().match(/[a-z0-9+#.]+/g) ?? [];
  return words
    .map((word) => word.replace(/^\.+|\.+$/g, ""))
    .filter((word) => word.length >= MIN_TERM_LENGTH && !STOP_WORDS.has(word));
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length >= MIN_SENTENCE_LENGTH);
}

// The resume without the sentences that give instructions to the ranker.
function scorableText(resume: string): string {
  return splitSentences(resume)
    .filter((sentence) => !looksLikeInjection(sentence))
    .join(" ");
}

function termCounts(terms: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const term of terms) {
    counts.set(term, (counts.get(term) ?? 0) + 1);
  }
  return counts;
}

type Vector = Map<string, number>;

function weigh(counts: Map<string, number>, idf: Map<string, number>): Vector {
  const vector: Vector = new Map();
  for (const [term, count] of counts) {
    vector.set(term, (1 + Math.log(count)) * (idf.get(term) ?? 0));
  }
  return vector;
}

function norm(vector: Vector): number {
  let sum = 0;
  for (const weight of vector.values()) {
    sum += weight * weight;
  }
  return Math.sqrt(sum);
}

function cosine(a: Vector, b: Vector, normA: number, normB: number): number {
  if (normA === 0 || normB === 0) {
    return 0;
  }
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  let dot = 0;
  for (const [term, weight] of small) {
    dot += weight * (large.get(term) ?? 0);
  }
  return dot / (normA * normB);
}

// Keeps the quote to one short passage, cut at a word boundary if the sentence is very long.
function clip(sentence: string): string {
  if (sentence.length <= MAX_QUOTE_LENGTH) {
    return sentence;
  }
  const cut = sentence.slice(0, MAX_QUOTE_LENGTH);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > MAX_QUOTE_LENGTH / 2 ? cut.slice(0, lastSpace) : cut).trim();
}

// The resume sentence that shares the most (rarity-weighted) terms with the job.
// Always a substring of `resume`. Never a sentence that gives instructions to the ranker.
function bestQuote(resume: string, jobTerms: Set<string>, idf: Map<string, number>): string {
  let best = "";
  let bestScore = -1;
  for (const sentence of splitSentences(resume)) {
    if (looksLikeInjection(sentence)) {
      continue;
    }
    let score = 0;
    for (const term of new Set(tokenize(sentence))) {
      if (jobTerms.has(term)) {
        score += idf.get(term) ?? 1;
      }
    }
    if (score > bestScore) {
      best = sentence;
      bestScore = score;
    }
  }
  if (best === "") {
    // A resume with no full sentence, such as a single short line.
    const trimmed = resume.trim();
    return looksLikeInjection(trimmed) ? "" : clip(trimmed);
  }
  return clip(best);
}

function reasonFor(score: number, sharedTerms: string[]): string {
  if (sharedTerms.length === 0) {
    return "The resume shares no key terms with the job description.";
  }
  const strength = score >= 60 ? "Strong" : score >= 30 ? "Good" : "Partial";
  const list = sharedTerms.slice(0, MAX_REASON_TERMS).join(", ");
  return `${strength} match: the resume covers ${sharedTerms.length} key term${sharedTerms.length === 1 ? "" : "s"} from the job, such as ${list}.`;
}

function unrankable(applicant: RankApplicant, reason: string): RankedApplicant {
  return {
    applicationId: applicant.applicationId,
    candidateId: applicant.candidateId,
    name: applicant.name,
    score: 0,
    reason,
    quote: "",
    method: "similarity",
  };
}

function rank(job: RankJob, applicants: RankApplicant[]): RankedApplicant[] {
  const jobTermList = tokenize(`${job.title ?? ""} ${job.description ?? ""}`);
  const jobCounts = termCounts(jobTermList);

  const resumeCounts = applicants.map((applicant) =>
    termCounts(tokenize(scorableText(String(applicant.resumeText ?? "")))),
  );

  // Inverse document frequency over the job and this job's resumes: a term that
  // few resumes use counts for more than one every resume uses.
  const documentCount = applicants.length + 1;
  const documentFrequency = new Map<string, number>();
  for (const counts of [jobCounts, ...resumeCounts]) {
    for (const term of counts.keys()) {
      documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1);
    }
  }
  const idf = new Map<string, number>();
  for (const [term, frequency] of documentFrequency) {
    idf.set(term, Math.log((1 + documentCount) / (1 + frequency)) + 1);
  }

  const jobVector = weigh(jobCounts, idf);
  const jobNorm = norm(jobVector);
  const jobTerms = new Set(jobCounts.keys());

  const ranked = applicants.map((applicant, index): RankedApplicant => {
    const resume = String(applicant.resumeText ?? "");
    if (resume.trim() === "") {
      return unrankable(applicant, "The resume is empty, so it cannot be matched to the job.");
    }
    const vector = weigh(resumeCounts[index], idf);
    const similarity = cosine(vector, jobVector, norm(vector), jobNorm);
    const score = Math.max(0, Math.min(100, Math.round(similarity * 100)));
    const shared = [...jobTerms]
      .filter((term) => resumeCounts[index].has(term))
      .sort((a, b) => (idf.get(b) ?? 0) - (idf.get(a) ?? 0) || a.localeCompare(b));
    return {
      applicationId: applicant.applicationId,
      candidateId: applicant.candidateId,
      name: applicant.name,
      score,
      reason: reasonFor(score, shared),
      quote: bestQuote(resume, jobTerms, idf),
      method: "similarity",
    };
  });

  // Highest score first. Array.sort is stable, so equal scores keep the order the
  // applicants came in, which is the order they applied.
  return ranked.sort((a, b) => b.score - a.score);
}

// Ranks every applicant for the job, best first. Never throws.
export function similarityRanker(job: RankJob, applicants: RankApplicant[]): RankedApplicant[] {
  try {
    return rank(job, applicants);
  } catch {
    return applicants.map((applicant) => unrankable(applicant, "The resume could not be matched to the job."));
  }
}
