import { afterAll, beforeEach, expect, test } from "vitest";
import { pool } from "../../db.js";
import { createHold, HoldRefusedError } from "../holds.service.js";

beforeEach(async () => {
  await pool.query("UPDATE event_seats SET hold_id = NULL");
  await pool.query("DELETE FROM hold_seats");
  await pool.query("DELETE FROM holds");
  await pool.query("DELETE FROM users WHERE role = 'customer'");
});

afterAll(async () => {
  await pool.end();
});

test("the test database has all 158 seats", async () => {
  const result = await pool.query("SELECT seat_id FROM event_seats");
  expect(result.rows.length).toBe(158);
});

async function openAllConnections(): Promise<void> {
  const clients = await Promise.all(
    Array.from({ length: 10 }, () => pool.connect()),
  );
  for (const client of clients) {
    client.release();
  }
}

async function getEventId(): Promise<string> {
  const result = await pool.query("SELECT id FROM events");
  return result.rows[0].id;
}

async function createCustomer(email: string): Promise<string> {
  const result = await pool.query(
    "INSERT INTO users (email, password_hash, role) VALUES ($1, 'test', 'customer') RETURNING id",
    [email],
  );
  return result.rows[0].id;
}

async function getSeatId(rowLabel: string, number: number): Promise<string> {
  const result = await pool.query(
    `
    SELECT seats.id
    FROM seats
    JOIN seat_rows ON seat_rows.id = seats.seat_row_id
    WHERE seat_rows.label = $1 AND seats.number = $2
    `,
    [rowLabel, number],
  );
  return result.rows[0].id;
}

test("Rahim can hold E-4 and E-5", async () => {
  // prepare
  const eventId = await getEventId();
  const rahimId = await createCustomer("rahim@example.com");
  const seatIds = [await getSeatId("E", 4), await getSeatId("E", 5)];

  // do
  const holdId = await createHold({
    userId: rahimId,
    eventId: eventId,
    seatIds: seatIds,
    idempotencyKey: "rahim-1",
  });

  // check
  const result = await pool.query(
    "SELECT seat_id FROM event_seats WHERE hold_id = $1 ORDER BY seat_id",
    [holdId],
  );
  const heldSeatIds = result.rows.map((row) => row.seat_id);

  expect(heldSeatIds).toEqual(seatIds);
});

test("TC-05: 50 customers want C-1 and C-2, only gets tem", async () => {
  const eventId = await getEventId();
  const seatIds = [await getSeatId("C", 1), await getSeatId("C", 2)];

  const customerIds: string[] = [];
  for (let i = 1; i <= 50; i++) {
    customerIds.push(await createCustomer(`customer${i}@example.com`));
  }

  await openAllConnections();

  const results = await Promise.allSettled(
    customerIds.map((customerId) =>
      createHold({
        userId: customerId,
        eventId,
        seatIds,
        idempotencyKey: "tc-05",
      }),
    ),
  );

  const winners = results.filter((result) => result.status === "fulfilled");
  const losers = results.filter((result) => result.status === "rejected");

  expect(winners.length).toBe(1);
  expect(losers.length).toBe(49);

  for (const loser of losers) {
    expect(loser.reason).toBeInstanceOf(HoldRefusedError);
    expect(loser.reason.violations[0].rule).toBe("SEAT_TAKEN");
    expect(loser.reason.violations[0].seatIds).toEqual(seatIds);
  }
});
