import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { SCHEDULING_URL, queryDb } from "./helpers.js";

describe("scheduling", () => {
  let jobIdWithSlots: string;
  let applicationWithInterview: string;
  let applicationWithoutInterview: string;

  beforeAll(() => {
    jobIdWithSlots = queryDb("SELECT job_id FROM interview_slots LIMIT 1");
    applicationWithInterview = queryDb("SELECT application_id FROM interviews LIMIT 1");
    applicationWithoutInterview = queryDb(
      "SELECT id FROM applications WHERE id NOT IN (SELECT application_id FROM interviews) LIMIT 1",
    );
  });

  it("lists slots for a job that has them", async () => {
    const response = await request(SCHEDULING_URL).get(`/slots?job_id=${jobIdWithSlots}`);
    expect(response.status).toBe(200);
    expect(response.body.length).toBeGreaterThan(0);
    for (const slot of response.body as { job_id: string; capacity: number }[]) {
      expect(slot.job_id).toBe(jobIdWithSlots);
      expect(slot.capacity).toBeGreaterThan(0);
    }
  });

  it("returns an empty list of slots for a job with none", async () => {
    const response = await request(SCHEDULING_URL).get(`/slots?job_id=${randomUUID()}`);
    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("lists interviews for an application that has one", async () => {
    const response = await request(SCHEDULING_URL).get(`/interviews?application_id=${applicationWithInterview}`);
    expect(response.status).toBe(200);
    expect(response.body.length).toBeGreaterThan(0);
  });

  it("returns an empty list of interviews for an application with none", async () => {
    const response = await request(SCHEDULING_URL).get(
      `/interviews?application_id=${applicationWithoutInterview}`,
    );
    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });
});

// M3-R1: booking checked the slot count and then inserted, as two steps, so
// requests that arrived together all passed the check. One round of requests
// does not always hit the gap, so the test books three fresh slots in a row.
describe("scheduling: booking a one-person slot", () => {
  const ROUNDS = 3;
  const REQUESTS_PER_SLOT = 60;
  const slotIds: string[] = [];
  let applicationIds: string[];

  function createOnePersonSlot(): string {
    return queryDb(
      `WITH s AS (
         INSERT INTO interview_slots (company_id, job_id, interviewer_id, starts_at, ends_at, capacity)
         SELECT company_id, job_id, interviewer_id,
                now() + interval '30 days', now() + interval '30 days 1 hour', 1
         FROM interview_slots LIMIT 1
         RETURNING id
       ) SELECT id FROM s`,
    );
  }

  beforeAll(() => {
    applicationIds = queryDb(`SELECT id FROM applications ORDER BY id LIMIT ${REQUESTS_PER_SLOT}`).split("\n");
  });

  afterAll(() => {
    // Interviews go with the slot (ON DELETE CASCADE).
    for (const slotId of slotIds) {
      queryDb(`DELETE FROM interview_slots WHERE id = '${slotId}'`);
    }
  });

  it("lets one simultaneous booking in and answers the rest with 409", async () => {
    expect(applicationIds).toHaveLength(REQUESTS_PER_SLOT);

    for (let round = 0; round < ROUNDS; round += 1) {
      const slotId = createOnePersonSlot();
      slotIds.push(slotId);

      const responses = await Promise.all(
        applicationIds.map((applicationId) =>
          request(SCHEDULING_URL)
            .post("/interviews")
            .send({ application_id: applicationId, slot_id: slotId }),
        ),
      );

      const created = responses.filter((response) => response.status === 201);
      const full = responses.filter((response) => response.status === 409);
      expect(created).toHaveLength(1);
      expect(full).toHaveLength(REQUESTS_PER_SLOT - 1);
      expect(queryDb(`SELECT count(*) FROM interviews WHERE slot_id = '${slotId}'`)).toBe("1");
    }
    // Bookings of one slot wait for each other, so give the three rounds time.
  }, 60_000);
});
