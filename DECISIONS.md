# Decisions

## C1 - What to lock when two customers choose seats in the same row

Locking only the seats a customer has chosen means less waiting, but it can leave a single seat stuck. If one customer takes E-1, E-2 and another takes E-4, E-5 at the same moment, they lock different seats, so nobody waits. Each check still sees the other customer's seats as free, so both holds are saved and E-3 is left alone. So I lock the whole seat row while the server checks and saves a hold, and unlock it as soon as the save is done. The second customer's request then waits for a moment, checks the row again, and is refused with a message that E-3 would be left alone. The cost is that customers choosing in the same row take turns, but only for the short time it takes to save, not for the 8 minutes of the hold.

## D1 - How the database makes a double sale impossible

I use a row lock. Every hold request first locks the whole seat row for that event, then reads the seats, checks the rules and saves the hold, all in one transaction. If two customers want the same seat, the second one waits, then sees that the seat is already taken and is refused. I tested this with 50 customers asking for the same two seats at the same moment: exactly one got them, and when I removed the lock, 10 did. I rejected a unique constraint on the seat, because a hold ends after 8 minutes and a constraint cannot check the time, so an expired hold would block the seat until something cleaned it up. It also cannot check the seats next door, which the lonely seat rule needs. The cost is that customers choosing in the same row wait for each other for a moment.

## D2 - When only two free seats are left side by side

I allow it. If a free gap has exactly two seats, a single customer leaves one seat alone whichever one they choose, so the strict rule would mean nobody can ever buy a single seat there. One sold seat is better than two empty ones, and another single customer can still book the seat that is left. In a gap of three or more seats the rule stays strict, because the customer has another choice that leaves nobody alone, so TC-02 and TC-03 are still blocked. I rejected allowing it only when two seats are left in the whole event, because that check reads every row and I would have to lock the whole event instead of one row. The cost is that a couple who comes later cannot sit in that gap.
