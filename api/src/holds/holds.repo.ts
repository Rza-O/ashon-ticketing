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
