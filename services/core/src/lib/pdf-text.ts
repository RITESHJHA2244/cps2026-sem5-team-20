import { extractText, getDocumentProxy } from "unpdf";

// Vercel rejects request bodies over 4.5 MB, so stay below that.
export const MAX_RESUME_BYTES = 4 * 1024 * 1024;
const MAX_TEXT_CHARS = 200_000;
// A crafted PDF must not keep the parser busy: give up after this long.
export const PARSE_TIMEOUT_MS = 10_000;

export type PdfTextResult =
  | { ok: true; text: string }
  | { ok: false; message: string };

function looksLikePdf(bytes: Uint8Array): boolean {
  // Every PDF starts with "%PDF-". Check the content, not the file name or type.
  return bytes.length >= 5 && String.fromCharCode(...bytes.subarray(0, 5)) === "%PDF-";
}

export async function extractResumeText(
  bytes: Uint8Array,
  timeoutMs: number = PARSE_TIMEOUT_MS,
): Promise<PdfTextResult> {
  if (bytes.length === 0) {
    return { ok: false, message: "the resume file is empty" };
  }
  if (bytes.length > MAX_RESUME_BYTES) {
    return { ok: false, message: "the resume must be 4 MB or smaller" };
  }
  if (!looksLikePdf(bytes)) {
    return { ok: false, message: "the resume must be a PDF file" };
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("PDF parse timed out")), timeoutMs);
  });
  try {
    const parse = async (): Promise<string> => {
      const pdf = await getDocumentProxy(bytes);
      const { text } = await extractText(pdf, { mergePages: true });
      return text;
    };
    // If the parser is too slow, the request stops waiting for it and answers
    // with the same "could not be read" message as for a broken PDF.
    const text = await Promise.race([parse(), timeout]);
    // Postgres text columns reject NUL characters, so drop them.
    const clean = text.replaceAll("\u0000", "").trim().slice(0, MAX_TEXT_CHARS);
    if (clean.length === 0) {
      return { ok: false, message: "no text found in the PDF; upload a PDF that is not a scan" };
    }
    return { ok: true, text: clean };
  } catch {
    return { ok: false, message: "the PDF could not be read; try another file" };
  } finally {
    clearTimeout(timer);
  }
}
