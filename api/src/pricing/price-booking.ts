export type SeatToPrice = {
  section: string;
  pricePoisha: number;
};

export type EarlyBird = {
  percent: number;
  sections: string[];
  endsAt: Date;
};

export type GroupDiscount = {
  percent: number;
  minSeats: number;
};

export type Coupon = {
  percent: number;
  maxDiscount: number;
  minSubtotal: number;
  endsAt: Date;
};

export type BookingDiscount = {
  name: "GROUP" | "COUPON" | "NONE";
  amount: number;
};

export type ServiceFee = {
  percent: number;
  min: number;
  max: number;
};

export type PricingRules = {
  earlyBird: EarlyBird | null;
  group: GroupDiscount | null;
  serviceFee: ServiceFee;
  vatPercent: number;
};

export type BookingPrice = {
  gross: number;
  earlyBirdDiscount: number;
  subtotal: number;
  discount: BookingDiscount;
  serviceFee: number;
  vat: number;
  payable: number;
};

export function getGross(seats: SeatToPrice[]): number {
  let gross = 0;

  for (const seat of seats) {
    gross += seat.pricePoisha;
  }
  return gross;
}

export function getEarlyBirdDiscount(
  seats: SeatToPrice[],
  earlyBird: EarlyBird | null,
  at: Date,
): number {
  return addUp(seats.map((seat) => getSeatEarlyBird(seat, earlyBird, at)));
}

export function getGroupDiscount(
  seatCount: number,
  subtotal: number,
  group: GroupDiscount | null,
): number {
  if (!group) return 0;
  if (seatCount < group.minSeats) return 0;

  return Math.round((subtotal * group.percent) / 100);
}

export function getCouponDiscount(
  subtotal: number,
  coupon: Coupon,
  at: Date,
): number {
  if (at >= coupon.endsAt) return 0;
  if (subtotal < coupon.minSubtotal) return 0;

  const discount = Math.round((subtotal * coupon.percent) / 100);

  return Math.min(discount, coupon.maxDiscount);
}

export function chooseDiscount(
  groupDiscount: number,
  couponDiscount: number,
): BookingDiscount {
  if (groupDiscount === 0 && couponDiscount === 0)
    return { name: "NONE", amount: 0 };

  if (couponDiscount > groupDiscount)
    return { name: "COUPON", amount: couponDiscount };

  return { name: "GROUP", amount: groupDiscount };
}

export function getServiceFee(
  afterDiscount: number,
  serviceFee: ServiceFee,
): number {
  const fee = Math.round((afterDiscount * serviceFee.percent) / 100);

  if (fee < serviceFee.min) return serviceFee.min;

  if (fee > serviceFee.max) return serviceFee.max;

  return fee;
}

export function getVat(
  afterDiscount: number,
  serviceFee: number,
  vatPercent: number,
) {
  return Math.round(((afterDiscount + serviceFee) * vatPercent) / 100);
}

export function roundToWholeTaka(poisha: number) {
  return Math.round(poisha / 100) * 100;
}

export function priceBooking(
  seats: SeatToPrice[],
  rules: PricingRules,
  coupon: Coupon | null,
  at: Date,
): BookingPrice {
  const gross = getGross(seats);
  const earlyBirdDiscount = getEarlyBirdDiscount(seats, rules.earlyBird, at);
  const subtotal = gross - earlyBirdDiscount;

  const groupDiscount = getGroupDiscount(seats.length, subtotal, rules.group);
  const couponDiscount = coupon ? getCouponDiscount(subtotal, coupon, at) : 0;
  const discount = chooseDiscount(groupDiscount, couponDiscount);
  const afterDiscount = subtotal - discount.amount;

  const serviceFee = getServiceFee(afterDiscount, rules.serviceFee);
  const vat = getVat(afterDiscount, serviceFee, rules.vatPercent);
  const payable = roundToWholeTaka(afterDiscount + serviceFee + vat);

  return {
    gross,
    earlyBirdDiscount,
    subtotal,
    discount,
    serviceFee,
    vat,
    payable,
  };
}

function addUp(numbers: number[]): number {
  let total = 0;

  for (const number of numbers) {
    total += number;
  }
  return total;
}

export function splitDiscount(prices: number[], discount: number): number[] {
  if (discount === 0) return prices.map(() => 0);

  const subtotal = addUp(prices);

  const shares = prices.map((price) =>
    Math.floor((discount * price) / subtotal),
  );
  const remainders = prices.map((price) => (discount * price) % subtotal);

  let leftover = discount - addUp(shares);

  while (leftover > 0) {
    const winner = remainders.indexOf(Math.max(...remainders));

    shares[winner] += 1;
    remainders[winner] = -1;
    leftover -= 1;
  }

  return shares;
}

function getSeatEarlyBird(
  seat: SeatToPrice,
  earlyBird: EarlyBird | null,
  at: Date,
): number {
  if (!earlyBird) return 0;
  if (at >= earlyBird.endsAt) return 0;
  if (!earlyBird.sections.includes(seat.section)) return 0;

  return Math.round((seat.pricePoisha * earlyBird.percent) / 100);
}

export function getNetPrices(
  seats: SeatToPrice[],
  earlyBird: EarlyBird | null,
  discount: number,
  at: Date,
): number[] {
  const prices = seats.map(
    (seat) => seat.pricePoisha - getSeatEarlyBird(seat, earlyBird, at),
  );
  const shares = splitDiscount(prices, discount);

  return prices.map((price, i) => price - shares[i]);
}
