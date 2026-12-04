import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

// A new teammate's settings come only from .env.example (copied to .env), not
// from the values CI sets for itself, so check the file they actually get.
function readEnvExample(): Record<string, string> {
  const text = readFileSync(new URL("../.env.example", import.meta.url), "utf8");
  const values: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)$/.exec(line);
    if (match) {
      values[match[1]] = match[2].trim();
    }
  }
  return values;
}

describe("env example", () => {
  it("gives a fresh clone a JWT_SECRET so login works", () => {
    const env = readEnvExample();
    expect(env.JWT_SECRET ?? "").not.toBe("");
  });
});
