// Validates the LLM's JSON reply. Anything malformed throws, and the caller
// falls back to the simple ranking.

export interface ParsedEntry {
  index: number;
  score: number;
  reason: string;
  quote: string;
}

export class RankingParseError extends Error {}

export function parseRanking(raw: string, applicantCount: number): ParsedEntry[] {
  const text = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new RankingParseError("LLM reply is not valid JSON");
  }

  const rankings = (body as { rankings?: unknown } | null)?.rankings;
  if (!Array.isArray(rankings)) {
    throw new RankingParseError("LLM reply has no rankings array");
  }

  const seen = new Set<number>();
  const entries: ParsedEntry[] = [];
  for (const item of rankings) {
    if (typeof item !== "object" || item === null) continue;
    const { id, score, reason, quote } = item as Record<string, unknown>;

    const match = typeof id === "string" ? /^r(\d+)$/.exec(id.trim()) : null;
    if (!match) continue;
    const index = Number(match[1]) - 1;
    if (index < 0 || index >= applicantCount || seen.has(index)) continue;

    const numericScore = typeof score === "number" ? score : Number(score);
    if (!Number.isFinite(numericScore)) continue;

    seen.add(index);
    entries.push({
      index,
      score: Math.round(Math.min(100, Math.max(0, numericScore))),
      reason: typeof reason === "string" ? reason.trim().slice(0, 300) : "",
      quote: typeof quote === "string" ? quote : "",
    });
  }

  if (entries.length === 0) {
    throw new RankingParseError("LLM reply ranks no known applicant");
  }
  return entries;
}
