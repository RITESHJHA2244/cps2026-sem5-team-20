import { describe, it, expect } from "vitest";
import { readdirSync } from "node:fs";

// A schema change can only be undone if every migration ships a .down.sql next
// to its .up.sql, so check the files the migration runner and the team rely on.
const migrationsDir = new URL("../migrations/", import.meta.url);

function migrationIds(suffix: string): string[] {
  return readdirSync(migrationsDir)
    .filter((f) => f.endsWith(suffix))
    .map((f) => f.slice(0, -suffix.length))
    .sort();
}

describe("migrations", () => {
  it("ships a .down.sql for every .up.sql so each schema change can be undone", () => {
    const up = migrationIds(".up.sql");
    const down = new Set(migrationIds(".down.sql"));
    const missingDown = up.filter((id) => !down.has(id));
    expect(missingDown).toEqual([]);
  });
});
