import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

// Anyone can run a database script from package.json against a database that
// already holds data, so no script may drop or empty it.
const packageFiles = [
  "../package.json",
  "../services/core/package.json",
  "../services/scheduling/package.json",
  "../services/notify/package.json",
  "../packages/shared/package.json",
];

const destructive = /\b(drop\s+(schema|table|database)|truncate|delete\s+from)\b/i;

describe("package.json scripts", () => {
  it("has no script that destroys data in a database that already holds some", () => {
    const offenders: string[] = [];
    for (const file of packageFiles) {
      const pkg = JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
      for (const [name, command] of Object.entries<string>(pkg.scripts ?? {})) {
        if (destructive.test(command)) {
          offenders.push(`${file} ${name}: ${command}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});
