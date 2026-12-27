// Integration tests: the pricing rules read from a real PostgreSQL database (ashon_test).

import type { PoolClient } from "pg";
import { afterAll, beforeAll, expect, test } from "vitest";
import { pool } from "../../db.js";
import { getEarlyBird, getGroupOffer } from "../pricing.repo..js";

let client: PoolClient;
let eventId: string;

beforeAll(async () => {
  client = await pool.connect();

  const result = await client.query(
    "SELECT id FROM events WHERE name = 'Dhaka Winter Concert'",
  );
  eventId = result.rows[0].id;
});

afterAll(async () => {
  client.release();
  await pool.end();
});

test("the early bird offer is read from the database", async () => {
  expect(await getEarlyBird(client, eventId)).toEqual({
    percent: 12,
    sections: ["GOLD", "SILVER"],
    endsAt: new Date("2027-01-01T00:00:00+06:00"),
  });
});

test("the group offer is read from the database", async () => {
  expect(await getGroupOffer(client, eventId)).toEqual({
    percent: 8,
    minSeats: 4,
  });
});

// Event 0 does not exist, so it has no rows, like an event without offers.
test("no row means no offer", async () => {
  expect(await getEarlyBird(client, "0")).toBeNull();
  expect(await getGroupOffer(client, "0")).toBeNull();
});
