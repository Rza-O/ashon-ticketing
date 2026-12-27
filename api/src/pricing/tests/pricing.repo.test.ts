// Integration tests: the pricing rules read from a real PostgreSQL database (ashon_test).

import type { PoolClient } from "pg";
import { afterAll, beforeAll, expect, test } from "vitest";
import { pool } from "../../db.js";
import {
  getCoupon,
  getEarlyBird,
  getEventFees,
  getGroupOffer,
  getPricingRules,
  getRefundTiers,
} from "../pricing.repo.js";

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

test("the service fee and VAT are read from the database", async () => {
  expect(await getEventFees(client, eventId)).toEqual({
    serviceFee: { percent: 2.5, min: 4000, max: 15000 },
    vatPercent: 5,
  });
});

// Without fees the price would be wrong, so this must stop, not carry on.
test("an event without fees is an error", async () => {
  await expect(getEventFees(client, "0")).rejects.toThrow("has no fees");
});

test("the coupon is found by its code", async () => {
  expect(await getCoupon(client, eventId, "STAGE15")).toEqual({
    percent: 15,
    maxDiscount: 60000,
    minSubtotal: 500000,
    endsAt: new Date("2027-01-10T00:00:00+06:00"),
  });
});

test("an unknown coupon code gives nothing", async () => {
  expect(await getCoupon(client, eventId, "FREE100")).toBeNull();
});

// getRefund takes the first tier that fits, so the order matters.
test("the refund tiers come with the most hours first", async () => {
  expect(await getRefundTiers(client, eventId)).toEqual([
    { minHours: 72, percent: 90 },
    { minHours: 24, percent: 50 },
  ]);
});

test("all the pricing rules come together", async () => {
  expect(await getPricingRules(client, eventId)).toEqual({
    earlyBird: {
      percent: 12,
      sections: ["GOLD", "SILVER"],
      endsAt: new Date("2027-01-01T00:00:00+06:00"),
    },
    group: { percent: 8, minSeats: 4 },
    serviceFee: { percent: 2.5, min: 4000, max: 15000 },
    vatPercent: 5,
  });
});
