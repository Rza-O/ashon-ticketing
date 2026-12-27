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
