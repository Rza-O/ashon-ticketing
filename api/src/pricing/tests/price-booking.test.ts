import { expect, test } from "vitest";
import { getGross, getEarlyBirdDiscount, getGroupDiscount } from "../price-booking.js";

test("two GOLD seats cost 4,500 taka", () => {
  const seats = [
    { section: "GOLD", pricePoisha: 225000 },
    { section: "GOLD", pricePoisha: 225000 },
  ];

  expect(getGross(seats)).toBe(450000);
});

const earlyBird = {
  percent: 12,
  sections: ["GOLD", "SILVER"],
  endsAt: new Date("2027-01-01T00:00:00+06:00"),
};

const rahimSeats = [
  { section: "GOLD", pricePoisha: 225000 },
  { section: "GOLD", pricePoisha: 225000 },
];

test("early bird takes 12% off one second before it ends", () => {
  const at = new Date("2026-12-31T23:59:59+06:00");

  expect(getEarlyBirdDiscount(rahimSeats, earlyBird, at)).toBe(54000);
});

test("early bird is over at exactly midnight", () => {
  const at = new Date("2027-01-01T00:00:00+06:00");

  expect(getEarlyBirdDiscount(rahimSeats, earlyBird, at)).toBe(0);
});

const group = { percent: 8, minSeats: 4 };

test("Karim's five seats get 8% off the subtotal", () => {
  expect(getGroupDiscount(5, 732600, group)).toBe(58608);
});

test("four seats are enough for the group discount", () => {
  expect(getGroupDiscount(4, 732600, group)).toBe(58608);
});

test("three seats get no group discount", () => {
  expect(getGroupDiscount(3, 732600, group)).toBe(0);
});
