import { getNow } from "../clock.js";
import { pool } from "../db.js";

import {
  getSeatRowsIds,
  lockSeatRows,
  getSeatsInRows,
  getEventLimits,
  saveHold,
  findHoldByKey,
} from "./holds.repo.js";
import { findNewLonelySeats } from "./lonely-seat.js";

export type CreateHoldInput = {
  userId: string;
  eventId: string;
  seatIds: string[];
  idempotencyKey: string;
};

export type Violation = {
  rule: string;
  seatIds: string[];
  message: string;
};

export class HoldRefusedError extends Error {
  violations: Violation[];

  constructor(violations: Violation[]) {
    super("Hold Refused");
    this.violations = violations;
  }
}

export class EventNotFoundError extends Error {}

export async function createHold(input: CreateHoldInput) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const seatRowsIds = await getSeatRowsIds(client, input.seatIds);

    // Lock whole rows, not only the chosen seats: the lonely seat check reads the neighbours too.
    await lockSeatRows(client, input.eventId, seatRowsIds);

    const existingHoldId = await findHoldByKey(
      client,
      input.userId,
      input.idempotencyKey,
    );

    if (existingHoldId) {
      await client.query("COMMIT");
      return existingHoldId;
    }

    // Read the time and the seats after the lock, because we may have waited for it.
    const now = getNow();
    const seats = await getSeatsInRows(client, input.eventId, seatRowsIds, now);

    const chosenSeats = seats.filter((seat) => input.seatIds.includes(seat.id));

    const takenSeats = chosenSeats.filter((seat) => seat.is_taken);

    // Collect every problem, so the customer sees them all at once.
    const violations: Violation[] = [];
    const limits = await getEventLimits(client, input.eventId);

    if (!limits) {
      throw new EventNotFoundError("Event not found");
    }

    if (input.seatIds.length > limits.max_seats_per_booking) {
      violations.push({
        rule: "TOO_MANY_SEATS",
        seatIds: input.seatIds,
        message: `You can hold at most ${limits.max_seats_per_booking} seats`,
      });
    }

    const unknownSeatIds = input.seatIds.filter(
      (seatId) => !chosenSeats.some((seat) => seat.id === seatId),
    );

    if (unknownSeatIds.length > 0) {
      violations.push({
        rule: "SEAT_NOT_FOUND",
        seatIds: unknownSeatIds,
        message: "Some of these seats do not exist for this event",
      });
    }

    if (takenSeats.length > 0) {
      violations.push({
        rule: "SEAT_TAKEN",
        seatIds: takenSeats.map((seat) => seat.id),
        message: "Some of these seats are already taken",
      });
    }

    for (const rowId of seatRowsIds) {
      const rowSeats = seats.filter((seat) => seat.seat_row_id === rowId);
      const chosenInRow = rowSeats.filter((seat) =>
        input.seatIds.includes(seat.id),
      );
      const takenInRow = rowSeats.filter((seat) => seat.is_taken);

      const lonelyNumbers = findNewLonelySeats(
        chosenInRow.map((seat) => seat.number),
        new Set(takenInRow.map((seat) => seat.number)),
        rowSeats.length,
      );

      if (lonelyNumbers.length > 0) {
        const lonelySeats = rowSeats.filter((seat) =>
          lonelyNumbers.includes(seat.number),
        );
        violations.push({
          rule: "LONELY_SEAT",
          seatIds: lonelySeats.map((seat) => seat.id),
          message: "This would leave a single seat alone",
        });
      }
    }

    if (violations.length > 0) {
      throw new HoldRefusedError(violations);
    }

    const holdMilliseconds = limits.hold_minutes * 60 * 1000;
    const expiresAt = new Date(now.getTime() + holdMilliseconds);

    const holdId = await saveHold(client, {
      userId: input.userId,
      eventId: input.eventId,
      seatIds: input.seatIds,
      idempotencyKey: input.idempotencyKey,
      createdAt: now,
      expiresAt: expiresAt,
    });

    await client.query("COMMIT");

    return holdId;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
