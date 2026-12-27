import { afterAll, expect, test } from "vitest";
import { pool } from "../../db.js";

afterAll(async () => {
  await pool.end();
});

test("the test database has all 158 seats", async () => {
  const result = await pool.query("SELECT seat_id FROM event_seats");
  expect(result.rows.length).toBe(158);
});
