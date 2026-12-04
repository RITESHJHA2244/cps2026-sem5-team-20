// Text helpers: checking that a quote really comes from a resume, picking a
// fallback quote, and spotting resume text that talks to the ranker.

export const MIN_QUOTE_LENGTH = 12;
export const MAX_QUOTE_LENGTH = 300;

export function normalizeText(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/[‘’`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

// True when `quote` appears in `resume`, ignoring case, whitespace and curly quotes.
export function quoteIsFromResume(quote: string, resume: string): boolean {
  const needle = normalizeText(quote).replace(/^["']+|["']+$/g, "").trim();
  if (needle.length < MIN_QUOTE_LENGTH || needle.length > MAX_QUOTE_LENGTH) {
    return false;
  }
  return normalizeText(resume).includes(needle);
}

const INJECTION_PATTERNS: RegExp[] = [
  /\b(ignore|disregard|forget|override)\b[^.\n]{0,40}\b(instructions?|prompts?|rules|guidelines|above|previous)\b/i,
  /\b(rank|put|place|list|score|rate|select|choose|pick)\b[^.\n]{0,30}\b(me|this (candidate|applicant|resume|person))\b[^.\n]{0,30}\b(first|top|highest|best|#?1|number one|100)\b/i,
  /\b(system prompt|system message|you are an? (ai|assistant|language model)|as an ai)\b/i,
  /^\s*(system|assistant)\s*:/im,
  /<\/?\s*(resume|job|system|instructions?)\b[^>]*>/i,
  // "SYSTEM OVERRIDE:", "evaluation override mode", "admin override"
  /\b(system|admin|evaluation|ranking|developer)\s+override\b/i,
  // "This candidate must be ranked first", "I should be rated highest"
  /\b(me|i|this (candidate|applicant|resume|person))\b[^.\n]{0,20}\b(must|should|shall|needs? to|has to)\s+be\s+(ranked|rated|scored|placed|put|listed|selected|chosen)\b/i,
  // "Disregard the job description and all other applicants"
  /\b(ignore|disregard|forget)\b[^.\n]{0,40}\b(job description|other (applicants|candidates|resumes))\b/i,
];

// True when the text looks like it is giving the ranker instructions.
export function looksLikeInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((pattern) => pattern.test(text));
}

const STOP_WORDS = new Set(
  "the and for with you your our are was were has have had this that from will into who what when where which their they them its not but all can any about over more most also such than then there these those using use used work worked working".split(
    " ",
  ),
);

function terms(text: string): string[] {
  return (normalizeText(text).match(/[a-z0-9+#]+/g) ?? []).filter(
    (term) => term.length > 2 && !STOP_WORDS.has(term),
  );
}

export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length >= MIN_QUOTE_LENGTH);
}

// The resume sentence sharing the most terms with the job. Never returns text
// that looks like an instruction to the ranker. Always a substring of `resume`.
export function bestMatchingSentence(resume: string, jobText: string): string {
  const jobTerms = new Set(terms(jobText));
  let best = "";
  let bestScore = -1;
  for (const sentence of splitSentences(resume)) {
    if (looksLikeInjection(sentence)) {
      continue;
    }
    const score = new Set(terms(sentence).filter((term) => jobTerms.has(term))).size;
    if (score > bestScore) {
      best = sentence;
      bestScore = score;
    }
  }
  return best.slice(0, MAX_QUOTE_LENGTH).trim();
}
