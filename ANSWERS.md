# Answers

Every number here is printed by the project's own code. With the containers running:

```sh
docker compose exec api npm run answers
```

The script is [`api/src/answers/print-answers.ts`](api/src/answers/print-answers.ts). It uses the same pricing and refund functions as the tests, and reads the prices, offers and refund tiers from the database. Saving bookings is not built, so bookings B1 to B6 are written in the script and not in the database.

## Q1 - Payable of each booking

All amounts are in BDT.

| Booking | Gross | Early bird | Subtotal | Discount | Service fee | VAT | **Payable** |
|---|---|---|---|---|---|---|---|
| B1 | 7,000.00 | 0.00 | 7,000.00 | none | 150.00 | 357.50 | **7,508** |
| B2 | 9,000.00 | 1,080.00 | 7,920.00 | group 633.60 | 150.00 | 371.82 | **7,808** |
| B3 | 3,825.00 | 459.00 | 3,366.00 | none | 84.15 | 172.51 | **3,623** |
| B4 | 3,825.00 | 0.00 | 3,825.00 | none | 95.63 | 196.03 | **4,117** |
| B5 | 8,025.00 | 0.00 | 8,025.00 | group 642.00 | 150.00 | 376.65 | **7,910** |
| B6 | 21,000.00 | 0.00 | 21,000.00 | group 1,680.00 | 150.00 | 973.50 | **20,444** |
| **Total** | | | | | | | **51,410** |

- **B2** entered `STAGE15`, but the coupon stops at 600.00 and the group discount is 633.60, so the group discount wins.
- **B3 and B4** entered `STAGE15` too, but their subtotals are below 5,000.
- **B3 and B4** are one second apart. B3 is the last second of the early bird offer, and B4 is just after it.

## Q2 - Revenue per business day in Asia/Dhaka

| Day | Bookings | Revenue |
|---|---|---|
| 2026-12-30 | B1 | 7,508 |
| 2026-12-31 | B2, B3 | 11,431 |
| 2027-01-01 | B4 | 4,117 |
| 2027-01-10 | B5, B6 | 28,354 |

This is the revenue at the time of payment, before the refund in Q4.

Dhaka is 6 hours ahead of UTC, so anything from 18:00 UTC already belongs to the next day in Dhaka. Grouping by UTC date would put three bookings on the wrong day:

| Booking | Day in Dhaka | Day in UTC |
|---|---|---|
| B2 | 2026-12-31, 00:15 | 2026-12-30 |
| B4 | 2027-01-01, 00:00 | 2026-12-31 |
| B5 | 2027-01-10, 00:00 | 2027-01-09 |

## Q3 - B5 step by step

B5 is D-5, D-6, D-7 (GOLD) and H-8 (SILVER), held at 2027-01-09 18:00:00 UTC. That is 10 January 2027, 00:00:00 in Dhaka.

| Step | Working | Result |
|---|---|---|
| Gross | 3 × 2,250 + 1,275 | 8,025.00 |
| Early bird | Ended on 1 January | 0.00 |
| Subtotal | 8,025.00 - 0.00 | 8,025.00 |
| Group discount | 4 seats, so 8% of 8,025.00. Exact, no rounding | 642.00 |
| Coupon | Expired | 0.00 |
| After discount | 8,025.00 - 642.00 | 7,383.00 |
| Service fee | 2.5% of 7,383.00 = 184.575, rounded half up to 184.58, then limited to the maximum | 150.00 |
| VAT | 5% of (7,383.00 + 150.00). Exact, no rounding | 376.65 |
| Payable | 7,383.00 + 150.00 + 376.65 = 7,909.65, rounded half up to whole BDT | **7,910** |

**Why it does not get `STAGE15`:** the coupon is valid only *before* 10 January 2027, 00:00 in Dhaka, and B5 was held at exactly that moment. The subtotal is high enough. One second earlier the coupon would be valid, but it would give only 600.00, so the group discount of 642.00 would still win and the price would be the same.

## Q4 - B2 cancels C-3 and C-4

**The refund is 1,821.60 BDT, under the 50% tier.**

- The event starts on 15 January 2027 at 19:00 in Dhaka, which is 13:00:00 UTC. The seats are cancelled at 13:00:01 UTC on 12 January. That is 71 hours, 59 minutes and 59 seconds before, one second too late for the 90% tier.
- Each seat costs 2,250.00. Early bird takes off 270.00, which leaves 1,980.00.
- The group discount of 633.60 is shared by four equal seats, 158.40 each. The net price is 1,980.00 - 158.40 = 1,821.60 per seat.
- The refund is 50% of 1,821.60 = 910.80 per seat, and 2 × 910.80 = **1,821.60**.

The refund happens to equal the net price of one seat, because it is half of two equal seats. The service fee and VAT are not refunded.

## Q5 - Occupancy after Q4

| Section | Sold | Seats | Occupancy |
|---|---|---|---|
| VIP | 8 (A-1 to A-8) | 20 | **40.00%** |
| GOLD | 5 (C-1, C-2, D-5, D-6, D-7) | 48 | **10.42%** |
| SILVER | 7 (G-1 to G-6, H-8) | 90 | **7.78%** |

## Q6 - Fewest single seats sold before row C is stuck

**The answer is 4.** One arrangement is C-3, C-6, C-9 and C-12 sold (`X` = sold, `_` = free):

```text
1  2  3  4  5  6  7  8  9  10 11 12
_  _  X  _  _  X  _  _  X  _  _  X
```

Sold in the order C-3, C-6, C-9, C-12, each sale is allowed when it happens. Afterwards every free seat is in a gap of two, and taking either one would leave the other alone.

**Why fewer is impossible**

1. Look at one group of free seats next to each other, and ask if a single customer can book there:
   - **1 seat:** yes. It was already alone, so booking it breaks nothing.
   - **2 seats:** no. The other seat would be left alone.
   - **3 or more seats:** yes. Taking the seat at the end leaves at least two together.
2. So the row is stuck only when every free group has exactly 2 seats.
3. Sold seats separate the groups, so 3 sold seats make at most 4 groups. That is at most 4 × 2 = 8 free seats.
4. But with 3 sold there are 12 - 3 = 9 free seats. They do not fit in 4 groups of two, so at least one seat can still be booked. With fewer sold seats there are even more free seats and fewer groups.

The script also checks this by following every possible order of sales. With 0, 1, 2 or 3 sold, no row is stuck. With 4 sold, 5 arrangements are.

This is the plain rule. With my change from D2, a seat in a gap of two can be booked, so the row never gets stuck this way.

## Q7 - Signature of the second webhook example

```text
122db64ebf4ce33508c07469890222bfa31bc97269f8592d17cc77e9f5589b88
```

It is the HMAC-SHA256, in hex, of `1798700300.` followed by the raw body, with the test secret from the brief. The same function gives exactly the signature in the brief for example 1, so the method is right.
