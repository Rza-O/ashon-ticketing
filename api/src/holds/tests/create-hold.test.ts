// Integration tests: the real createHold on a real PostgreSQL database (ashon_test).
//
//   Rahim   a normal hold is saved
//   TC-05   50 customers want the same seats, one wins
//   TC-06   two holds in one row never leave a seat alone
//   TC-07   the same seats in opposite order never deadlock
//   TC-14   an expired hold frees its seats without a worker
//   TC-01   more than 6 seats are refused
//   TC-15   a double click gives one hold

import { afterAll, beforeEach, expect, test, afterEach } from "vitest";
import { pool } from "../../db.js";
import {
  createHold,
  EventNotFoundError,
  HoldRefusedError,
} from "../holds.service.js";
import { setNow } from "../../clock.js";

// Setup

// Seats point to holds, so the pointers are cleared before the holds are deleted.
async function clearHolds(): Promise<void> {
  await pool.query("UPDATE event_seats SET hold_id = NULL");
  await pool.query("DELETE FROM hold_seats");
  await pool.query("DELETE FROM holds");
}

beforeEach(async () => {
  await clearHolds();
  await pool.query("DELETE FROM users WHERE role = 'customer'");
});

// Back to the real time, so one test cannot change the clock for the next.
afterEach(() => {
  setNow(null);
});

afterAll(async () => {
  await pool.end();
});

test("the test database has all 158 seats", async () => {
  const result = await pool.query("SELECT seat_id FROM event_seats");
  expect(result.rows.length).toBe(158);
});

// Helpers

// Without this, only one connection is open at first and the requests do not really compete.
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

// Ids differ between databases, so seats are found by row and number.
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

// One customer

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

// Customers competing for seats

// Without the row lock this gives 10 winners, one per connection.
test("TC-05: 50 customers want C-1 and C-2, only one gets them", async () => {
  const eventId = await getEventId();
  const seatIds = [await getSeatId("C", 1), await getSeatId("C", 2)];

  const customerIds: string[] = [];
  for (let i = 1; i <= 50; i++) {
    customerIds.push(await createCustomer(`customer${i}@example.com`));
  }

  await openAllConnections();

  // No await inside the map: all 50 start together.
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

// Two customers click at the same moment, 20 times. One must win, and the other must get
// a normal refusal, not a crash or a deadlock error.
async function expectOneWinner(
  firstSeatIds: string[],
  secondSeatIds: string[],
) {
  const eventId = await getEventId();
  const rahimId = await createCustomer("rahim@example.com");
  const karimId = await createCustomer("karim@example.com");

  await openAllConnections();

  for (let i = 1; i <= 20; i++) {
    await clearHolds();

    const results = await Promise.allSettled([
      createHold({
        userId: rahimId,
        eventId,
        seatIds: firstSeatIds,
        idempotencyKey: "rahim",
      }),
      createHold({
        userId: karimId,
        eventId,
        seatIds: secondSeatIds,
        idempotencyKey: "karim",
      }),
    ]);

    const winners = results.filter((result) => result.status === "fulfilled");
    const losers = results.filter((result) => result.status === "rejected");

    expect(winners.length).toBe(1);
    expect(losers[0]?.reason).toBeInstanceOf(HoldRefusedError);
  }
}

// Each hold is fine alone, but together they would leave E-3 alone.
test("TC-06: E-1, E-2 and E-4, E-5 together never leave E-3 alone", async () => {
  const firstSeatIds = [await getSeatId("E", 1), await getSeatId("E", 2)];
  const secondSeatIds = [await getSeatId("E", 4), await getSeatId("E", 5)];

  await expectOneWinner(firstSeatIds, secondSeatIds);
});

// Both need the same row lock, so neither can hold one lock while waiting for another.
test("TC-07: the same seats in opposite order never deadlock", async () => {
  const c1 = await getSeatId("C", 1);
  const c2 = await getSeatId("C", 2);
  const c3 = await getSeatId("C", 3);

  await expectOneWinner([c1, c2, c3], [c3, c2, c1]);
});

// Expired holds

// There is no worker here at all: the seats are free because the time has passed.
test("TC-14: after 8 minutes the seats are free again, with no worker", async () => {
  const eventId = await getEventId();
  const rahimId = await createCustomer("rahim@example.com");
  const karimId = await createCustomer("karim@example.com");
  const seatIds = [await getSeatId("E", 4), await getSeatId("E", 5)];

  setNow(new Date("2026-12-31T20:00:00+06:00"));
  await createHold({
    userId: rahimId,
    eventId,
    seatIds,
    idempotencyKey: "rahim-1",
  });

  // One second before the hold ends, the seats are still Rahim's.
  setNow(new Date("2026-12-31T20:07:59+06:00"));
  await expect(
    createHold({
      userId: karimId,
      eventId,
      seatIds,
      idempotencyKey: "karim-1",
    }),
  ).rejects.toThrow(HoldRefusedError);

  // Exactly 8 minutes later they are free.
  setNow(new Date("2026-12-31T20:08:00+06:00"));
  const holdId = await createHold({
    userId: karimId,
    eventId,
    seatIds,
    idempotencyKey: "karim-2",
  });

  const result = await pool.query(
    "SELECT hold_id FROM event_seats WHERE seat_id = ANY($1)",
    [seatIds],
  );
  expect(result.rows).toEqual([{ hold_id: holdId }, { hold_id: holdId }]);
});

// Limits and repeated requests

// H-1 to H-7 are free and leave nobody alone, so the limit is the only problem.
test("TC-01: 7 seats are too many", async () => {
  const eventId = await getEventId();
  const rahimId = await createCustomer("rahim@example.com");

  const seatIds: string[] = [];
  for (let number = 1; number <= 7; number++) {
    seatIds.push(await getSeatId("H", number));
  }

  await expect(
    createHold({
      userId: rahimId,
      eventId,
      seatIds,
      idempotencyKey: "rahim-1",
    }),
  ).rejects.toMatchObject({ violations: [{ rule: "TOO_MANY_SEATS" }] });
});

// Both clicks carry the same key and run at the same moment.
test("TC-15: a double click gives one hold and the same answer", async () => {
  const eventId = await getEventId();
  const rahimId = await createCustomer("rahim@example.com");
  const seatIds = [await getSeatId("E", 4), await getSeatId("E", 5)];
  const click = {
    userId: rahimId,
    eventId,
    seatIds,
    idempotencyKey: "rahim-1",
  };

  await openAllConnections();
  const [firstHoldId, secondHoldId] = await Promise.all([
    createHold(click),
    createHold(click),
  ]);

  expect(secondHoldId).toBe(firstHoldId);

  const result = await pool.query("SELECT id FROM holds");
  expect(result.rows.length).toBe(1);
});

// Ids start at 1, so there is never an event 0.
test("an event that does not exist is refused", async () => {
  const rahimId = await createCustomer("rahim@example.com");
  const seatIds = [await getSeatId("E", 4), await getSeatId("E", 5)];

  await expect(
    createHold({
      userId: rahimId,
      eventId: "0",
      seatIds,
      idempotencyKey: "rahim-1",
    }),
  ).rejects.toThrow(EventNotFoundError);
});
