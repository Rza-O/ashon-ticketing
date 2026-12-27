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

export function getGross(seats: SeatToPrice[]): number {
  let gross = 0;

  for (const seat of seats) {
    gross += seat.pricePoisha;
  }
  return gross;
}

export function getEarlyBirdDiscount(
  seats: SeatToPrice[],
  earlyBird: EarlyBird,
  at: Date,
): number {
  if (at >= earlyBird.endsAt) {
    return 0;
  }

  let discount = 0;

  for (const seat of seats) {
    if (earlyBird.sections.includes(seat.section)) {
      discount += Math.round((seat.pricePoisha * earlyBird.percent) / 100);
    }
  }
  return discount;
}

export function getGroupDiscount(
  seatCount: number,
  subtotal: number,
  group: GroupDiscount,
): number {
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
