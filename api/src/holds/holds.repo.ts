import type { PoolClient } from "pg";

export async function lockSeatRows(
  client: PoolClient,
  eventId: string,
  seatRowsIds: string[],
): Promise<void> {
  await client.query(
    `
        SELECT seat_row_id
        FROM event_rows
        WHERE event_id = $1 AND seat_row_id = ANY($2)
        ORDER BY seat_row_id
        FOR UPDATE
        `,
    [eventId, seatRowsIds],
  );
}

export type SeatInRow = {
  id: string;
  seat_row_id: string;
  number: number;
  is_taken: boolean;
};

export async function getSeatsInRows(
  client: PoolClient,
  eventId: string,
  seatRowsIds: string[],
  now: Date,
): Promise<SeatInRow[]> {
  const result = await client.query<SeatInRow>(
    `
        SELECT
            seats.id,
            seats.seat_row_id,
            seats.number,
            COALESCE(holds.expires_at > $3, false) AS is_taken
        FROM event_seats
        JOIN seats ON seats.id = event_seats.seat_id
        LEFT JOIN holds ON holds.id = event_seats.hold_id
        WHERE event_seats.event_id = $1 AND seats.seat_row_id = ANY($2)
        ORDER BY seats.seat_row_id, seats.number
        `,
    [eventId, seatRowsIds, now],
  );

  return result.rows;
}

export type NewHold = {
  userId: string;
  eventId: string;
  seatIds: string[];
  idempotencyKey: string;
  createdAt: Date;
  expiresAt: Date;
};

export async function saveHold(
  client: PoolClient,
  hold: NewHold,
): Promise<string> {
  const result = await client.query<{ id: string }>(
    `
        INSERT INTO holds(user_id, event_id, idempotency_key, created_at, expires_at)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id
        `,
    [
      hold.userId,
      hold.eventId,
      hold.idempotencyKey,
      hold.createdAt,
      hold.expiresAt,
    ],
  );

  const holdId = result.rows[0].id;

  await client.query(
    `
    INSERT INTO hold_seats(hold_id, seat_id)
    SELECT $1::bigint, unnest($2::bigint[])
    `,
    [holdId, hold.seatIds],
  );

  await client.query(
    `
    UPDATE event_seats
    SET hold_id = $1
    WHERE event_id = $2 AND seat_id = ANY($3)
    `,
    [holdId, hold.eventId, hold.seatIds],
  );

  return holdId;
}

export async function getSeatRowsIds(
  client: PoolClient,
  seatIds: string[],
): Promise<string[]> {
  const result = await client.query<{ seat_row_id: string }>(
    "SELECT DISTINCT seat_row_id FROM seats WHERE id = ANY($1)",
    [seatIds],
  );

  return result.rows.map((row) => row.seat_row_id);
}

export type EventLimits = {
  hold_minutes: number;
  max_seats_per_booking: number;
};

export async function getEventLimits(
  client: PoolClient,
  eventId: string,
): Promise<EventLimits | undefined> {
  const result = await client.query<EventLimits>(
    "SELECT hold_minutes, max_seats_per_booking FROM events WHERE id = $1",
    [eventId],
  );
  return result.rows[0];
}

export async function findHoldByKey(
  client: PoolClient,
  userId: string,
  idempotencyKey: string,
): Promise<string | undefined> {
  const result = await client.query<{ id: string }>(
    "SELECT id FROM holds WHERE user_id = $1 AND idempotency_key = $2",
    [userId, idempotencyKey],
  );
  return result.rows[0]?.id;
}
