import { describe, it, expect } from "vitest";
import request from "supertest";
import { readFileSync } from "node:fs";
import { CORE_URL, queryDb } from "./helpers.js";

describe("feature flags", () => {
  it("exposes feature_flags.endpoint in deployment.yml", () => {
    const yaml = readFileSync(new URL("../deployment.yml", import.meta.url), "utf8");
    expect(yaml).toMatch(/feature_flags:\s*\n\s*endpoint:\s*\/flags/);
  });

  it("returns 200 with flag map without authentication", async () => {
    const response = await request(CORE_URL).get("/flags");
    expect(response.status).toBe(200);
    expect(typeof response.body).toBe("object");
    expect(response.body).not.toBeNull();
    const keys = Object.keys(response.body);
    expect(keys.length).toBeGreaterThan(0);
  });

  it("reflects flag changes in the database without redeploying", async () => {
    const initial = await request(CORE_URL).get("/flags");
    expect(initial.status).toBe(200);
    const [flagName] = Object.keys(initial.body);
    expect(flagName).toBeDefined();

    const originalVal = initial.body[flagName];
    const toggledVal = !originalVal;

    try {
      queryDb(`UPDATE feature_flags SET value = ${toggledVal} WHERE name = '${flagName}';`);
      const updated = await request(CORE_URL).get("/flags");
      expect(updated.status).toBe(200);
      expect(updated.body[flagName]).toBe(toggledVal);
    } finally {
      queryDb(`UPDATE feature_flags SET value = ${originalVal} WHERE name = '${flagName}';`);
    }
  });
});

