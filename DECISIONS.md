# Decisions

## C1 - What to lock when two customers choose seats in the same row

Locking only the seats a customer has chosen means less waiting, but it can leave a single seat stuck. If one customer takes E-1, E-2 and another takes E-4, E-5 at the same moment, they lock different seats, so nobody waits. Each check still sees the other customer's seats as free, so both holds are saved and E-3 is left alone. So I lock the whole seat row while the server checks and saves a hold, and unlock it as soon as the save is done. The second customer's request then waits for a moment, checks the row again, and is refused with a message that E-3 would be left alone. The cost is that customers choosing in the same row take turns, but only for the short time it takes to save, not for the 8 minutes of the hold.

## D1 - How the database makes a double sale impossible

I use a row lock. Every hold request first locks the whole seat row for that event, then reads the seats, checks the rules and saves the hold, all in one transaction. If two customers want the same seat, the second one waits, then sees that the seat is already taken and is refused. I tested this with 50 customers asking for the same two seats at the same moment: exactly one got them, and when I removed the lock, 10 did. I rejected a unique constraint on the seat, because a hold ends after 8 minutes and a constraint cannot check the time, so an expired hold would block the seat until something cleaned it up. It also cannot check the seats next door, which the lonely seat rule needs. The cost is that customers choosing in the same row wait for each other for a moment.

## D2 - When only two free seats are left side by side

I allow it. If a free gap has exactly two seats, a single customer leaves one seat alone whichever one they choose, so the strict rule would mean nobody can ever buy a single seat there. One sold seat is better than two empty ones, and another single customer can still book the seat that is left. In a gap of three or more seats the rule stays strict, because the customer has another choice that leaves nobody alone, so TC-02 and TC-03 are still blocked. I rejected allowing it only when two seats are left in the whole event, because that check reads every row and I would have to lock the whole event instead of one row. The cost is that a couple who comes later cannot sit in that gap.

## C2 - Why money is not stored as a float

Computers can't store most decimal numbers exactly, so money kept as a float picks up tiny errors. I tried `1.15 * 100` in JavaScript and got `114.99999999999999` instead of 115. If that gets rounded down, one poisha is lost. It sounds like nothing, but after thousands of bookings the totals no longer match what customers paid. So I store all money as whole poisha, and after each percentage step I round to the nearest poisha, with half going up.

The rounding in TC-11, in poisha:

- After the discount: 448,800 - 35,904 = 412,896
- Service fee: 2.5% of 412,896 = 10,322.4, which rounds down to 10,322 (103.22 BDT)
- VAT: 5% of (412,896 + 10,322) = 5% of 423,218 = 21,160.9, which rounds up to 21,161 (211.61 BDT)
- Payable: 412,896 + 10,322 + 21,161 = 444,379, which is 4,443.79 BDT and rounds to 4,444 BDT

# Planned decisions, not built

The answers above describe code that exists and is tested. The answers below are plans for the parts I did not have time to build. D5 is missing, because it is about a seat map that does not exist yet.

## C3 - The server crashes after saving the payment

1. The payment is already saved, so the booking is paid. The gateway got no answer, and no ticket job was queued.
2. The gateway counts this as a failure and sends the message again, with the same `event_id` and a new timestamp and signature.
3. The server finds that `event_id` in its saved messages, so it does not count the payment a second time. It still queues the ticket job, then answers `200`.
4. The job creates the tickets. A unique constraint on booking and seat means that running it twice cannot make two tickets for one seat.
5. If all 5 retries fail too, a regular check looks for paid bookings without tickets and queues the job for them.

The important point is that a repeated message must not be ignored completely: the money part is skipped, but the ticket part is asked for again.

## D3 - Payment arrives one minute after the hold expired

I would lock the seat rows, as a new hold does, and look at who has the seats now. If all of them are still free, I would confirm the booking, because the customer has paid and nobody else loses anything. If someone else has even one of them, the new owner keeps it, and the whole late payment is marked for refund, because a group may not want only some of its seats. The customer sees either "Your booking is confirmed", or "Your hold ended and these seats were taken. You will get all your money back", with a link to choose again. I rejected refusing every late payment, because it punishes a customer whose bank was slow even when the seats are free. In both cases the message from the gateway is saved, so no payment is lost.

## D4 - Booking states

| From | To | When |
|---|---|---|
| (new) | `pending` | The customer goes to checkout |
| `pending` | `paid` | A valid payment for the right amount, while the customer still has the seats |
| `pending` | `expired` | The hold ended without a payment |
| `expired` | `paid` | A late payment, and the seats are still free |
| `pending`, `expired` | `refund_due` | A late payment, and the seats belong to someone else |
| `refund_due` | `refunded` | The money was sent back |
| `paid` | `cancelled` | The customer cancelled all the seats |

A failed payment does not change the state, because the customer can try again while the hold lasts. A wrong amount does not change it either: the message is saved with the reason, for an organizer to see. If only some seats are cancelled, the booking stays `paid`, and each cancelled seat is marked on its own.

To stop an illegal change, every update names the state it expects, such as `UPDATE bookings SET status = 'paid' WHERE id = $1 AND status IN ('pending', 'expired')`. If no row changes, the move was not allowed, so a "failed" message that comes after "succeeded" does nothing. A `CHECK` constraint also refuses any state that is not in the list. The table I have today allows only `pending` and `paid`, so it would need a new migration.

## D6 - A browser misses 20 WebSocket messages

Each event would have a version number that goes up by one with every seat change, in the same transaction as the change. Every message carries that number. If the browser has version 50 and the next message says 71, it knows that it missed 20. It then loads the whole seat map again with a normal request, which also returns the version, and continues from there. It does the same after every reconnect, because if nothing changes after that, no new message would reveal the gap. I would load the whole map instead of only the missed messages, because it is small (158 seats) and cannot go wrong halfway. The cost is that all holds for one event update the same number, so they wait for each other for a moment when they save.

## C4 - Why page 5,000 is slow, even with an index

With `OFFSET`, the database cannot jump straight to page 5,000. With 20 bookings per page, it must walk past 99,980 bookings and throw them away, only to return 20. The index gives the right order, but the skipped entries still have to be read. I would use keyset pagination: remember the payment time and id of the last booking on the page, and ask for the next 20 after it, with an index on event, payment time and id. Every page then costs about the same. The cost is that the booking list gets "next" and "previous" instead of a jump to any page number.

## D7 - 20,000 people open the seat map in the same minute

I have not tested this load, so this is what I expect. The database connections would run out first: that is more than 330 seat maps a second on average, with much higher peaks at the start, and one API process has only 10 connections by default. The seat map would get slow, and so would the holds, because they use the same connections.

I would change things in this order:

1. **Measure**, with a load test, to see what really breaks first.
2. **Cache the seat map** in Redis for about one second, so thousands of people share one database read. A hold still checks the real database, so an old map cannot cause a double sale.
3. **Serve the web app's files from a CDN**, so the API handles only data.
4. **Run several API servers**, with Redis passing seat changes between them. Send the changes in small groups, because one change to 20,000 browsers is 20,000 messages.
5. **Add a waiting room** that lets people in at a steady speed. The seat row locks make customers in one row take turns, and more servers cannot fix that.
