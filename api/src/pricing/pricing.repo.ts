import type { PoolClient } from "pg";
import type {
  EarlyBird,
  GroupDiscount,
  Coupon,
  ServiceFee,
  PricingRules,
} from "./price-booking.js";
import type { RefundTier } from "./refund.js";

export type EventFees = {
  serviceFee: ServiceFee;
  vatPercent: number;
};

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

export async function getEventFees(
  client: PoolClient,
  eventId: string,
): Promise<EventFees> {
  const result = await client.query(
    `
    SELECT service_fee_percent, service_fee_min_poisha, service_fee_max_poisha, vat_percent
    FROM event_fees
    WHERE event_id = $1
    `,
    [eventId],
  );

  const row = result.rows[0];
  if (!row) throw new Error(`Event ${eventId} has no fees`);

  return {
    serviceFee: {
      percent: Number(row.service_fee_percent),
      min: row.service_fee_min_poisha,
      max: row.service_fee_max_poisha,
    },
    vatPercent: Number(row.vat_percent),
  };
}

export async function getCoupon(
  client: PoolClient,
  eventId: string,
  code: string,
): Promise<Coupon | null> {
  const result = await client.query(
    `
    SELECT percent, max_discount_poisha, min_subtotal_poisha, ends_at
    FROM coupons
    WHERE event_id = $1 AND code = $2
    `,
    [eventId, code],
  );

  const row = result.rows[0];
  if (!row) return null;

  return {
    percent: Number(row.percent),
    maxDiscount: row.max_discount_poisha,
    minSubtotal: row.min_subtotal_poisha,
    endsAt: row.ends_at,
  };
}

export async function getRefundTiers(
  client: PoolClient,
  eventId: string,
): Promise<RefundTier[]> {
  const result = await client.query(
    "SELECT min_hours, percent FROM refund_tiers WHERE event_id = $1 ORDER BY min_hours DESC",
    [eventId],
  );

  return result.rows.map((row) => ({
    minHours: row.min_hours,
    percent: Number(row.percent),
  }));
}


export async function getPricingRules(
  client: PoolClient,
  eventId: string,
): Promise<PricingRules> {
  const earlyBird = await getEarlyBird(client, eventId);
  const group = await getGroupOffer(client, eventId);
  const { serviceFee, vatPercent } = await getEventFees(client, eventId);

  return { earlyBird, group, serviceFee, vatPercent };
}
