// Unit tests: the lonely seat rule alone, with plain seat numbers and no database.
//
//   TC-02   a choice that leaves a seat alone is refused, a better one is allowed
//   TC-03   every lonely seat is reported, not only the first
//   TC-04   a seat that was already alone can be booked
//   D2      one seat of a gap of two is allowed

import { expect, test } from "vitest";
import { findNewLonelySeats } from "../lonely-seat.js";

const rowLength = 12;

test("TC-02: C-6 and C-7 would leave C-5 alone", () => {
  const takenSeats = new Set([1, 2, 3, 4]);

  const lonelySeats = findNewLonelySeats([6, 7], takenSeats, rowLength);

  expect(lonelySeats).toEqual([5]);
});

test("TC-02: C-5 and C-6 are allowed", () => {
  const takenSeats = new Set([1, 2, 3, 4]);

  const lonelySeats = findNewLonelySeats([5, 6], takenSeats, rowLength);

  expect(lonelySeats).toEqual([]);
});

test("TC-03: D-2, D-3 and D-5 would leave D-1 and D-4 alone", () => {
  const takenSeats = new Set<number>();

  const lonelySeats = findNewLonelySeats([2, 3, 5], takenSeats, rowLength);

  expect(lonelySeats).toEqual([1, 4]);
});

test("TC-04: F-2 is allowed because it was already alone", () => {
  const takenSeats = new Set([1, 3]);

  const lonelySeats = findNewLonelySeats([2], takenSeats, rowLength);

  expect(lonelySeats).toEqual([]);
});

// D2: whichever seat is chosen, the other is left alone, so we allow it.
test("D2: one seat of a gap of 2 is allowed", () => {
  const takenSeats = new Set([1, 2, 5]);

  const lonelySeats = findNewLonelySeats([3], takenSeats, rowLength);

  expect(lonelySeats).toEqual([]);
});

test("D2: the middle seat of a gap of 3 is still refused", () => {
  const takenSeats = new Set([1, 2, 6]);

  const lonelySeats = findNewLonelySeats([4], takenSeats, rowLength);

  expect(lonelySeats).toEqual([3, 5]);
});
