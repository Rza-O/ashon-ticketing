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
