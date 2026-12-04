import type { ChatMessage, LlmCall } from "./types";

// Groq's OpenAI-compatible chat API. Free tier, no card. The key comes only from
// the GROQ_API_KEY env var and is never logged.
export const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
// Groq retires models (llama-3.3-70b-versatile went in Nov 2026). If the configured
// model is gone (HTTP 404), the next model in the list is tried before the caller
// falls back to the simple ranking.
export const DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b";
export const BACKUP_GROQ_MODEL = "qwen/qwen3.8-27b";
export const DEFAULT_TIMEOUT_MS = 20_000;

export class LlmError extends Error {}

export interface GroqOptions {
  apiKey: string;
  // Tried in order; the next one is used only when Groq answers 404 (model not found).
  models?: string[];
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export function groqLlm(options: GroqOptions): LlmCall {
  const fetchImpl = options.fetchImpl ?? fetch;
  const models = options.models?.length ? options.models : [DEFAULT_GROQ_MODEL];
  return async (messages: ChatMessage[]) => {
    let lastStatus = 0;
    for (const model of models) {
      let response: Response;
      try {
        response = await fetchImpl(GROQ_URL, {
          method: "POST",
          headers: {
            authorization: `Bearer ${options.apiKey}`,
            "content-type": "application/json",
          },
          body: JSON.stringify({
            model,
            messages,
            temperature: 0,
            max_tokens: 4096,
            response_format: { type: "json_object" },
          }),
          signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
        });
      } catch (error) {
        throw new LlmError(`LLM request failed: ${error instanceof Error ? error.name : "unknown"}`);
      }

      if (response.status === 404) {
        // This model does not exist (any more); try the next one.
        lastStatus = 404;
        continue;
      }
      if (!response.ok) {
        // 429 means the free-tier limit is used up; the caller falls back.
        throw new LlmError(`LLM request returned HTTP ${response.status}`);
      }

      const body = (await response.json().catch(() => null)) as {
        choices?: Array<{ message?: { content?: unknown } }>;
      } | null;
      const content = body?.choices?.[0]?.message?.content;
      if (typeof content !== "string" || content.length === 0) {
        throw new LlmError("LLM reply has no content");
      }
      return content;
    }
    throw new LlmError(`LLM request returned HTTP ${lastStatus}: no configured model is available`);
  };
}

// null when no key is set, so the app runs on the fallback ranking alone.
export function llmFromEnv(env: NodeJS.ProcessEnv = process.env): LlmCall | null {
  const apiKey = env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }
  const configured = env.GROQ_MODEL?.trim() || DEFAULT_GROQ_MODEL;
  const models = [...new Set([configured, DEFAULT_GROQ_MODEL, BACKUP_GROQ_MODEL])];
  return groqLlm({ apiKey, models });
}
