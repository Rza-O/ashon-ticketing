export type RefundTier = {
  minHours: number;
  percent: number;
};

const MS_PER_HOUR = 60 * 60 * 1000;

export function getRefund(
  netPrice: number,
  tiers: RefundTier[],
  eventStartsAt: Date,
  cancelledAt: Date,
): number {
  const hoursLeft =
    (eventStartsAt.getTime() - cancelledAt.getTime()) / MS_PER_HOUR;

  const tier = tiers.find((tier) => hoursLeft >= tier.minHours);

  if (!tier) return 0;

  return Math.round((netPrice * tier.percent) / 100);
}
