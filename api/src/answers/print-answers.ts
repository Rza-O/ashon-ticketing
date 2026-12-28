import { createHmac } from "node:crypto";
import type { PoolClient } from "pg";
import { pool } from "../db.js";
import { isLonely } from "../holds/lonely-seat.js";
import { getNetPrices, priceBooking } from "../pricing/price-booking.js";
import {
  getCoupon,
  getPricingRules,
  getRefundTiers,
} from "../pricing/pricing.repo.js";
import { getRefund } from "../pricing/refund.js";

// The six paid bookings from the brief. Seats are in row and number order.
const bookings = [
  { name: "B1", at: "2026-12-30T17:45:00Z", coupon: null, seats: ["A-1", "A-2"] },
  { name: "B2", at: "2026-12-30T18:15:00Z", coupon: "STAGE15", seats: ["C-1", "C-2", "C-3", "C-4"] },
  { name: "B3", at: "2026-12-31T17:59:59Z", coupon: "STAGE15", seats: ["G-1", "G-2", "G-3"] },
  { name: "B4", at: "2026-12-31T18:00:00Z", coupon: "STAGE15", seats: ["G-4", "G-5", "G-6"] },
  { name: "B5", at: "2027-01-09T18:00:00Z", coupon: "STAGE15", seats: ["D-5", "D-6", "D-7", "H-8"] },
  { name: "B6", at: "2027-01-10T06:30:00Z", coupon: null, seats: ["A-3", "A-4", "A-5", "A-6", "A-7", "A-8"] },
];

const cancelledSeats = ["C-3", "C-4"];
const cancelledAt = new Date("2027-01-12T13:00:01Z");

function taka(poisha: number): string {
  return (poisha / 100).toFixed(2);
}

function dhakaDay(date: Date): string {
  return date.toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
}

function utcDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

// Helpers for reading the event

type EventSeat = { label: string; section: string; pricePoisha: number };

async function getEvent(client: PoolClient) {
  const result = await client.query<{ id: string; starts_at: Date }>(
    "SELECT id, starts_at FROM events WHERE name = 'Dhaka Winter Concert'",
  );
  return result.rows[0];
}

async function getEventSeats(
  client: PoolClient,
  eventId: string,
): Promise<EventSeat[]> {
  const result = await client.query<EventSeat>(
    `
    SELECT
      seat_rows.label || '-' || seats.number AS label,
      sections.name AS section,
      event_sections.price_poisha AS "pricePoisha"
    FROM event_seats
      JOIN seats ON seats.id = event_seats.seat_id
      JOIN seat_rows ON seat_rows.id = seats.seat_row_id
      JOIN sections ON sections.id = seat_rows.section_id
      JOIN event_sections ON event_sections.section_id = sections.id
        AND event_sections.event_id = event_seats.event_id
    WHERE event_seats.event_id = $1
    `,
    [eventId],
  );
  return result.rows;
}

function findSeats(eventSeats: EventSeat[], labels: string[]): EventSeat[] {
  return labels.map((label) => {
    const seat = eventSeats.find((seat) => seat.label === label);
    if (!seat) throw new Error(`Seat ${label} does not exist`);
    return seat;
  });
}

// Q1 to Q5: prices, revenue, refund and occupancy

async function printBookingAnswers(client: PoolClient): Promise<void> {
  const event = await getEvent(client);
  const eventSeats = await getEventSeats(client, event.id);
  const rules = await getPricingRules(client, event.id);
  const refundTiers = await getRefundTiers(client, event.id);

  const revenuePerDay = new Map<string, number>();
  const soldSeats = new Set<string>();
  let total = 0;

  console.log("Q1 and Q3: the price of each booking");
  for (const booking of bookings) {
    const at = new Date(booking.at);
    const seats = findSeats(eventSeats, booking.seats);
    const coupon = booking.coupon
      ? await getCoupon(client, event.id, booking.coupon)
      : null;
    const price = priceBooking(seats, rules, coupon, at);

    console.log(
      `${booking.name}  gross ${taka(price.gross)}`,
      `| early bird ${taka(price.earlyBirdDiscount)}`,
      `| subtotal ${taka(price.subtotal)}`,
      `| ${price.discount.name} ${taka(price.discount.amount)}`,
      `| fee ${taka(price.serviceFee)}`,
      `| VAT ${taka(price.vat)}`,
      `| payable ${taka(price.payable)}`,
    );

    total += price.payable;
    const day = dhakaDay(at);
    revenuePerDay.set(day, (revenuePerDay.get(day) ?? 0) + price.payable);
    booking.seats.forEach((label) => soldSeats.add(label));
  }
  console.log(`Total payable ${taka(total)}`);

  console.log("\nQ2: revenue per business day in Asia/Dhaka");
  for (const [day, revenue] of revenuePerDay) {
    console.log(`${day}  ${taka(revenue)}`);
  }
  for (const booking of bookings) {
    const at = new Date(booking.at);
    if (dhakaDay(at) !== utcDay(at)) {
      console.log(`${booking.name} is on ${dhakaDay(at)} in Dhaka, but ${utcDay(at)} in UTC`);
    }
  }

  console.log("\nQ4: B2 cancels C-3 and C-4");
  const b2 = bookings[1];
  const b2At = new Date(b2.at);
  const b2Seats = findSeats(eventSeats, b2.seats);
  const b2Coupon = await getCoupon(client, event.id, "STAGE15");
  const b2Price = priceBooking(b2Seats, rules, b2Coupon, b2At);
  const netPrices = getNetPrices(b2Seats, rules.earlyBird, b2Price.discount.amount, b2At);

  let refunded = 0;
  for (const label of cancelledSeats) {
    const netPrice = netPrices[b2.seats.indexOf(label)];
    const refund = getRefund(netPrice, refundTiers, event.starts_at, cancelledAt);
    console.log(`${label}  net price ${taka(netPrice)} | refund ${taka(refund)}`);
    refunded += refund;
    soldSeats.delete(label);
  }
  const hoursLeft = (event.starts_at.getTime() - cancelledAt.getTime()) / 3_600_000;
  console.log(`Refund ${taka(refunded)}, with ${hoursLeft.toFixed(4)} hours left`);

  console.log("\nQ5: occupancy after Q4");
  for (const section of ["VIP", "GOLD", "SILVER"]) {
    const inSection = eventSeats.filter((seat) => seat.section === section);
    const sold = inSection.filter((seat) => soldSeats.has(seat.label)).length;
    const percent = ((sold / inSection.length) * 100).toFixed(2);
    console.log(`${section}  ${sold} of ${inSection.length} = ${percent}%`);
  }
}

// Q6: the plain rule, without the change from D2

const rowLength = 12;

function canBookOne(seat: number, taken: Set<number>): boolean {
  if (taken.has(seat)) return false;

  const takenAfter = new Set([...taken, seat]);
  for (let other = 1; other <= rowLength; other++) {
    const isNewlyLonely =
      isLonely(other, takenAfter, rowLength) && !isLonely(other, taken, rowLength);
    if (isNewlyLonely) return false;
  }
  return true;
}

// Follows every possible order of single sales, one sale at a time, until a row is stuck.
function printLonelySeatAnswer(): void {
  console.log("\nQ6: fewest single seats sold before row C is stuck");
  let rows: number[][] = [[]];

  for (let sold = 0; sold <= rowLength; sold++) {
    const nextRows = new Map<string, number[]>();
    const stuckRows: number[][] = [];

    for (const row of rows) {
      const taken = new Set(row);
      let isStuck = true;

      for (let seat = 1; seat <= rowLength; seat++) {
        if (!canBookOne(seat, taken)) continue;
        isStuck = false;
        const next = [...row, seat].sort((a, b) => a - b);
        nextRows.set(next.join(","), next);
      }
      if (isStuck) stuckRows.push(row);
    }

    console.log(`${sold} sold: ${rows.length} possible rows, ${stuckRows.length} stuck`);
    if (stuckRows.length > 0) {
      for (const row of stuckRows) console.log(`stuck with ${row.join(", ")} sold`);
      return;
    }
    rows = [...nextRows.values()];
  }
}

// Q7: the webhook signature

function sign(timestamp: string, rawBody: string): string {
  return createHmac("sha256", "whsec_fullstack_test")
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");
}

function printSignatures(): void {
  console.log("\nQ7: webhook signatures");
  const example1 = '{"event_id":"evt_1001","type":"payment.succeeded","payment_ref":"PAY-1001","amount":7220}';
  const example2 = '{"event_id":"evt_1002","type":"payment.failed","payment_ref":"PAY-1002","amount":4060}';
  console.log(`Example 1  ${sign("1798700000", example1)}`);
  console.log(`Example 2  ${sign("1798700300", example2)}`);
}

const client = await pool.connect();
try {
  await printBookingAnswers(client);
  printLonelySeatAnswer();
  printSignatures();
} finally {
  client.release();
  await pool.end();
}
