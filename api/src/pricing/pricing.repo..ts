import type { PoolClient } from "pg";
import type { EarlyBird, GroupDiscount } from "./price-booking.js";

export async function getEarlyBird(
  client: PoolClient,
  eventId: string,
): Promise<EarlyBird | null> {
  const result = await client.query(
    `
    SELECT eb.percent, eb.ends_at, array_agg(s.name ORDER BY s.name) AS sections
    FROM early_birds eb
      JOIN early_bird_sections ebs ON ebs.event_id = eb.event_id
      JOIN sections s ON s.id = ebs.section_id
    WHERE eb.event_id = $1
    GROUP BY eb.event_id
    `,
    [eventId],
  );

  const row = result.rows[0];
  if (!row) return null;

  return {
    percent: Number(row.percent),
    sections: row.sections,
    endsAt: row.ends_at,
  };
}

export async function getGroupOffer(
  client: PoolClient,
  eventId: string,
): Promise<GroupDiscount | null> {
  const result = await client.query(
    "SELECT min_seats, percent FROM group_discounts WHERE event_id = $1",
    [eventId],
  );

  const row = result.rows[0];
  if (!row) return null;

  return {
    percent: Number(row.percent),
    minSeats: row.min_seats,
  };
}