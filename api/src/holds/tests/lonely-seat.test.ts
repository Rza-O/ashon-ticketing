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
