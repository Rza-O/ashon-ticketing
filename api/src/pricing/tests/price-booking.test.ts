//   Gross        the seat prices added up
//   Early bird   12% off GOLD and SILVER before 1 January
//   Group        8% off the subtotal for 4 or more seats
//   Coupon       STAGE15: 15% off, with a cap, a minimum and an end date
//   Choosing     only the bigger of group and coupon counts
//   Service fee  2.5% after the discount, from 40 to 150 taka
//   VAT          5% of the discounted amount plus the service fee
//   Payable      the total, rounded to whole taka

import { expect, test } from "vitest";
import {
  getGross,
  getEarlyBirdDiscount,
  getGroupDiscount,
  getCouponDiscount,
  chooseDiscount,
  getServiceFee,
  getVat,
  roundToWholeTaka,
  priceBooking,
  splitDiscount,
  getNetPrices,
} from "../price-booking.js";

// Gross

test("two GOLD seats cost 4,500 taka", () => {
  const seats = [
    { section: "GOLD", pricePoisha: 225000 },
    { section: "GOLD", pricePoisha: 225000 },
  ];

  expect(getGross(seats)).toBe(450000);
});

// Early bird

const earlyBird = {
  percent: 12,
  sections: ["GOLD", "SILVER"],
  endsAt: new Date("2027-01-01T00:00:00+06:00"),
};

const rahimSeats = [
  { section: "GOLD", pricePoisha: 225000 },
  { section: "GOLD", pricePoisha: 225000 },
];

// 12% of 225,000 is 27,000 for each of the two seats.
test("early bird takes 12% off one second before it ends", () => {
  const at = new Date("2026-12-31T23:59:59+06:00");

  expect(getEarlyBirdDiscount(rahimSeats, earlyBird, at)).toBe(54000);
});

// The offer is for holds made before midnight, so midnight itself is too late.
test("early bird is over at exactly midnight", () => {
  const at = new Date("2027-01-01T00:00:00+06:00");

  expect(getEarlyBirdDiscount(rahimSeats, earlyBird, at)).toBe(0);
});

// Group discount

const group = { percent: 8, minSeats: 4 };

// Subtotal of 2 GOLD and 3 SILVER seats: 832,500 gross - 99,900 early bird = 732,600.
test("Karim's five seats get 8% off the subtotal", () => {
  expect(getGroupDiscount(5, 732600, group)).toBe(58608);
});

test("four seats are enough for the group discount", () => {
  expect(getGroupDiscount(4, 732600, group)).toBe(58608);
});

test("three seats get no group discount", () => {
  expect(getGroupDiscount(3, 732600, group)).toBe(0);
});

// Coupon

const stage15 = {
  percent: 15,
  maxDiscount: 60000,
  minSubtotal: 500000,
  endsAt: new Date("2027-01-10T00:00:00+06:00"),
};

const beforeCouponEnds = new Date("2027-01-09T23:59:59+06:00");

// 15% would be 109,890, so the cap applies.
test("the coupon never gives more than 600 taka", () => {
  expect(getCouponDiscount(732600, stage15, beforeCouponEnds)).toBe(60000);
});

// STAGE15 always reaches its cap, so only a bigger cap can show that the 15% is right.
test("the coupon gives the full 15% when the cap is higher", () => {
  const bigCap = { ...stage15, maxDiscount: 200000 };

  expect(getCouponDiscount(732600, bigCap, beforeCouponEnds)).toBe(109890);
});

test("a subtotal of exactly 5,000 taka can use the coupon", () => {
  expect(getCouponDiscount(500000, stage15, beforeCouponEnds)).toBe(60000);
});

test("one poisha less than 5,000 taka cannot use the coupon", () => {
  expect(getCouponDiscount(499999, stage15, beforeCouponEnds)).toBe(0);
});

test("the coupon is over at exactly midnight", () => {
  expect(getCouponDiscount(732600, stage15, stage15.endsAt)).toBe(0);
});

// Choosing the bigger discount

// The TC-08 amounts.
test("the coupon wins when it is bigger", () => {
  expect(chooseDiscount(58608, 60000)).toEqual({
    name: "COUPON",
    amount: 60000,
  });
});

// The TC-09 amounts: without early bird the subtotal is higher, so 8% beats the cap.
test("the group discount wins when it is bigger", () => {
  expect(chooseDiscount(66600, 60000)).toEqual({
    name: "GROUP",
    amount: 66600,
  });
});

// The brief says that group wins when both are equal.
test("the group discount wins a tie", () => {
  expect(chooseDiscount(60000, 60000)).toEqual({
    name: "GROUP",
    amount: 60000,
  });
});

test("no discount when both are zero", () => {
  expect(chooseDiscount(0, 0)).toEqual({ name: "NONE", amount: 0 });
});

// Service fee

const serviceFee = { percent: 2.5, min: 4000, max: 15000 };

// 2.5% would be 16,815, so the maximum applies.
test("the service fee is never more than 150 taka", () => {
  expect(getServiceFee(672600, serviceFee)).toBe(15000);
});

// The TC-11 amounts: 2.5% is exactly 10,322.4, which rounds down.
test("the service fee is 2.5%, rounded to a whole poisha", () => {
  expect(getServiceFee(412896, serviceFee)).toBe(10322);
});

// One SILVER seat: 2.5% would be 3,188, so the minimum applies.
test("the service fee is never less than 40 taka", () => {
  expect(getServiceFee(127500, serviceFee)).toBe(4000);
});

// VAT

// The TC-08 amounts.
test("VAT is 5% of the discounted amount plus the service fee", () => {
  expect(getVat(672600, 15000, 5)).toBe(34380);
});

// The TC-11 amounts: 5% is exactly 21,160.9, which rounds up.
test("VAT is rounded to a whole poisha", () => {
  expect(getVat(412896, 10322, 5)).toBe(21161);
});

// Payable

// The TC-08 total: 7,219.80 taka becomes 7,220.
test("the payable is rounded to whole taka", () => {
  expect(roundToWholeTaka(721980)).toBe(722000);
});

// 50 poisha goes up, 49 goes down.
test("exactly half a taka rounds up", () => {
  expect(roundToWholeTaka(444350)).toBe(444400);
  expect(roundToWholeTaka(444349)).toBe(444300);
});

// The whole price, with the brief's own numbers

const rules = { earlyBird, group, serviceFee, vatPercent: 5 };

const vip = { section: "VIP", pricePoisha: 350000 };
const gold = { section: "GOLD", pricePoisha: 225000 };
const silver = { section: "SILVER", pricePoisha: 127500 };

const beforeNewYear = new Date("2026-12-31T23:59:59+06:00");
const newYear = new Date("2027-01-01T00:00:00+06:00");

// Karim's five seats, one second before early bird ends.
test("TC-08: the coupon beats the group discount", () => {
  const seats = [gold, gold, silver, silver, silver];

  expect(priceBooking(seats, rules, stage15, beforeNewYear)).toEqual({
    gross: 832500,
    earlyBirdDiscount: 99900,
    subtotal: 732600,
    discount: { name: "COUPON", amount: 60000 },
    serviceFee: 15000,
    vat: 34380,
    payable: 722000,
  });
});

// The same seats one second later.
test("TC-09: without early bird the group discount wins", () => {
  const seats = [gold, gold, silver, silver, silver];

  expect(priceBooking(seats, rules, stage15, newYear)).toEqual({
    gross: 832500,
    earlyBirdDiscount: 0,
    subtotal: 832500,
    discount: { name: "GROUP", amount: 66600 },
    serviceFee: 15000,
    vat: 39045,
    payable: 819900,
  });
});

// The total is 20,443.50 taka, exactly half, so it rounds up.
test("TC-10: six VIP seats", () => {
  const seats = [vip, vip, vip, vip, vip, vip];

  expect(priceBooking(seats, rules, stage15, newYear)).toEqual({
    gross: 2100000,
    earlyBirdDiscount: 0,
    subtotal: 2100000,
    discount: { name: "GROUP", amount: 168000 },
    serviceFee: 15000,
    vat: 97350,
    payable: 2044400,
  });
});

// The subtotal is under 5,000 taka, so the coupon gives nothing.
test("TC-11: four SILVER seats are too cheap for the coupon", () => {
  const seats = [silver, silver, silver, silver];

  expect(priceBooking(seats, rules, stage15, beforeNewYear)).toEqual({
    gross: 510000,
    earlyBirdDiscount: 61200,
    subtotal: 448800,
    discount: { name: "GROUP", amount: 35904 },
    serviceFee: 10322,
    vat: 21161,
    payable: 444400,
  });
});

// Splitting the discount across the seats

// Rounding down loses one poisha. C-1 and C-2 tie for it, so the earlier seat gets it.
test("the discount is split by price, and no poisha is lost", () => {
  const prices = [198000, 198000, 112200, 112200, 112200];

  expect(splitDiscount(prices, 60000)).toEqual([
    16217, 16216, 9189, 9189, 9189,
  ]);
});

// Karim's TC-08 booking. Together: 672,600, the subtotal minus the coupon.
test("TC-12: the net price of each seat", () => {
  const seats = [gold, gold, silver, silver, silver];

  const netPrices = getNetPrices(seats, earlyBird, 60000, beforeNewYear);

  expect(netPrices).toEqual([181783, 181784, 103011, 103011, 103011]);
});

// Another venue may have no early bird and no group offer.
test("an event without offers charges the full price", () => {
  const noOffers = { ...rules, earlyBird: null, group: null };
  const seats = [gold, gold, silver, silver, silver];

  const price = priceBooking(seats, noOffers, null, beforeNewYear);

  expect(price.subtotal).toBe(832500);
  expect(price.discount).toEqual({ name: "NONE", amount: 0 });
});