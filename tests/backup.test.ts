import { describe, it, expect } from "vitest";
import { execSync } from "node:child_process";
import { readdirSync, unlinkSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { queryDb } from "./helpers.js";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const backupsDir = path.join(rootDir, "backups");

describe("backup and restore", () => {
  it("dumps the database to backups/<iso8601>.sql and restores it", () => {
    const beforeCount = Number(queryDb("SELECT count(*) FROM candidates;"));
    expect(beforeCount).toBeGreaterThan(0);

    const existingBackups = new Set(
      existsSync(backupsDir)
        ? readdirSync(backupsDir).filter((f) => f.endsWith(".sql"))
        : [],
    );

    // make backup dumps the running database
    execSync("make backup", { cwd: rootDir, stdio: "pipe" });

    const currentBackups = readdirSync(backupsDir).filter((f) => f.endsWith(".sql"));
    const createdFiles = currentBackups.filter((f) => !existingBackups.has(f));
    expect(createdFiles.length).toBe(1);

    const dumpFile = createdFiles[0];
    // Check filename matches ISO 8601 format e.g. 2026-11-01T21:45:00Z.sql
    expect(dumpFile).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z\.sql$/);

    try {
      // Simulate data loss
      queryDb("DELETE FROM candidates;");
      expect(Number(queryDb("SELECT count(*) FROM candidates;"))).toBe(0);

      // make restore brings back the data
      execSync(`make restore FILE=backups/${dumpFile}`, {
        cwd: rootDir,
        stdio: "pipe",
      });

      const afterCount = Number(queryDb("SELECT count(*) FROM candidates;"));
      expect(afterCount).toBe(beforeCount);
    } finally {
      const dumpPath = path.join(backupsDir, dumpFile);
      if (existsSync(dumpPath)) {
        unlinkSync(dumpPath);
      }
    }
  });
});

