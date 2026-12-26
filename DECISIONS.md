# Decisions

## C1 - What to lock when two customers choose seats in the same row

Locking only the seats a customer has chosen means less waiting, but it can leave a single seat stuck. If one customer takes E-1, E-2 and another takes E-4, E-5 at the same moment, they lock different seats, so nobody waits. Each check still sees the other customer's seats as free, so both holds are saved and E-3 is left alone. So I lock the whole seat row while the server checks and saves a hold, and unlock it as soon as the save is done. The second customer's request then waits for a moment, checks the row again, and is refused with a message that E-3 would be left alone. The cost is that customers choosing in the same row take turns, but only for the short time it takes to save, not for the 8 minutes of the hold.
 