// Unit tests: how much a customer gets back for one cancelled seat.
//
//   72 hours or more before the event    90% of the net price
//   24 hours or more                     50%
//   Less than 24 hours                   nothing

import { expect, test } from "vitest";
import { getRefund } from "../refund.js";

const tiers = [
  { minHours: 72, percent: 90 },
  { minHours: 24, percent: 50 },
];

const eventStartsAt = new Date("2027-01-15T19:00:00+06:00");

// Net prices from TC-12.
const c1 = 181783;
const g3 = 103011;

test("TC-13: exactly 72 hours before, 90% comes back", () => {
  const cancelledAt = new Date("2027-01-12T19:00:00+06:00");

  expect(getRefund(c1, tiers, eventStartsAt, cancelledAt)).toBe(163605);
  expect(getRefund(g3, tiers, eventStartsAt, cancelledAt)).toBe(92710);
});

test("TC-13: one second later, 50% comes back", () => {
  const cancelledAt = new Date("2027-01-12T19:00:01+06:00");

  expect(getRefund(c1, tiers, eventStartsAt, cancelledAt)).toBe(90892);
  expect(getRefund(g3, tiers, eventStartsAt, cancelledAt)).toBe(51506);
});

test("one second less than 24 hours before, nothing comes back", () => {
  const cancelledAt = new Date("2027-01-14T19:00:01+06:00");

  expect(getRefund(c1, tiers, eventStartsAt, cancelledAt)).toBe(0);
});