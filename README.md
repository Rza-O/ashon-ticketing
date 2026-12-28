# Ashon Ticketing

The backend of a live event ticketing platform, built for the DevsStream full stack assessment.

**This is a partial submission.** Part A (seat holds) is finished and tested. In Part B (pricing and refunds), all the calculations are finished and tested, but they are not connected to a booking yet. Payments, the user interface, login and reports are not built. The full list is under [What is unfinished](#what-is-unfinished).

I chose to finish the parts where mistakes cost the most, selling a seat twice and charging the wrong amount, instead of starting every part.

**Stack:** Node.js 26, Express 5, TypeScript in strict mode, PostgreSQL 17 with plain SQL (`pg`), Vitest, Docker Compose.

## Setup

You need Docker, with ports 3000 and 5432 free.

```sh
docker compose up --build
```

The first start creates the tables, loads the seed data, creates a separate test database and starts the API on http://localhost:3000. No `.env` file is needed.

To start again from an empty database:

```sh
docker compose down -v
docker compose up --build
```

### Run all the tests

With the containers running:

```sh
docker compose exec api npm test
```

This runs 56 tests. The database tests use the real PostgreSQL, in their own database `ashon_test`.

### Run the API without Docker

```sh
docker compose up -d db
cd api
npm ci
cp .env.example .env
npm run dev
```

Before `npm run dev`, set this in `.env`: `DATABASE_URL=postgres://ashon:local_dev_only@localhost:5432/ashon`

## Try it

There is no seat map yet, so look up the ids first:

```sh
docker compose exec db psql -U ashon -d ashon -c "SELECT es.event_id, r.label || '-' || s.number AS seat, s.id AS seat_id FROM event_seats es JOIN seats s ON s.id = es.seat_id JOIN seat_rows r ON r.id = s.seat_row_id WHERE r.label = 'C' ORDER BY s.number"
```

On a new database the event is `1`, C-1 is `21` and C-2 is `22`. Hold both:

```sh
curl -i http://localhost:3000/holds \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: first-try" \
  -d '{"eventId":"1","seatIds":["21","22"]}'
```

- Send it again with the same key: you get the same hold.
- Send it with a new key: you get `409` and the two taken seats.

### Endpoints

| Endpoint | What it does |
|---|---|
| `GET /health` | Shows that the API is running |
| `GET /events/:id` | Name and start time of an event, or `404` |
| `POST /holds` | Holds all the chosen seats, or none of them |

Answers of `POST /holds`:

| Status | When |
|---|---|
| `201` | The seats are held. The same `Idempotency-Key` returns the same hold |
| `400` | The key is missing, or the ids are not valid |
| `404` | The event does not exist |
| `409` | Refused. Lists every violation, each with a rule, the seat ids and a message |

The rules are `TOO_MANY_SEATS`, `SEAT_NOT_FOUND`, `SEAT_TAKEN` and `LONELY_SEAT`.

### Test accounts

| Role | Email |
|---|---|
| Customer | `customer@example.com` |
| Organizer | `organizer@example.com` |

Login is not built, so these accounts have no usable password. Every hold made through the API belongs to the test customer.

## Architecture

```mermaid
flowchart LR
  Client[HTTP client] --> Route[holds.route<br/>checks input, picks status]
  Route --> Service[holds.service<br/>transaction and decision]
  Service --> Lonely[lonely-seat<br/>pure rule]
  Service --> Clock[clock<br/>the only source of now]
  Service --> HoldsRepo[holds.repo<br/>SQL]
  HoldsRepo --> DB[(PostgreSQL)]
  PricingRepo[pricing.repo<br/>loads the rules] --> DB
  Tests[Automated tests] --> Pricing[price-booking and refund<br/>pure functions]
  Tests --> PricingRepo
```

The pricing code is used only by the tests today. It joins the main flow when a hold becomes a booking.

**What happens in `POST /holds`**, all in one transaction:

1. Lock the whole seat row of every chosen seat, always in the same order.
2. If this key was used before, return that hold.
3. Read the time and the seats, after the lock.
4. Check every rule and collect all the violations.
5. Save the hold, or roll back.

## Database

```mermaid
erDiagram
  venues ||--o{ sections : has
  sections ||--o{ seat_rows : has
  seat_rows ||--o{ seats : has
  venues ||--o{ events : hosts
  users ||--o{ events : organizes
  events ||--o{ event_sections : "price per section"
  sections ||--o{ event_sections : ""
  events ||--o{ event_rows : "locked by a hold"
  seat_rows ||--o{ event_rows : ""
  events ||--o{ event_seats : "who has it now"
  seats ||--o{ event_seats : ""
  users ||--o{ holds : makes
  events ||--o{ holds : ""
  holds |o--o{ event_seats : ""
  holds ||--o{ hold_seats : "history"
  seats ||--o{ hold_seats : ""
  events ||--o| event_fees : ""
  events ||--o| early_birds : ""
  early_birds ||--o{ early_bird_sections : ""
  event_sections ||--o| early_bird_sections : ""
  events ||--o| group_discounts : ""
  events ||--o{ coupons : ""
  events ||--o{ refund_tiers : ""
  holds ||--o| bookings : "not used yet"
  bookings ||--o{ booking_seats : ""
  seats ||--o{ booking_seats : ""
```

The most important constraints:

| Table | Constraint | Why |
|---|---|---|
| `event_seats` | Primary key (`event_id`, `seat_id`) | One record per seat per event, so a seat points to one hold at most |
| `event_rows` | Primary key (`event_id`, `seat_row_id`) | The record that a hold locks |
| `holds` | Unique (`user_id`, `idempotency_key`) | A repeated request cannot make a second hold |
| `holds` | `expires_at > created_at` | A hold always lasts some time |
| `seats` | Unique (`seat_row_id`, `number`) | No duplicate seats |
| `coupons` | Unique (`event_id`, `code`) | One meaning per code in an event |
| `bookings` | Unique `hold_id` and `payment_ref` | One booking per hold |

**Indexes:** only the ones PostgreSQL makes for the primary keys and unique constraints. More indexes belong with the reports, where they can be measured on 200,000 bookings.

Money is stored in whole poisha. The full schema is in `api/migrations/`.

## Trade-offs

More detail is in [DECISIONS.md](DECISIONS.md).

| Choice | What it gives | What it costs |
|---|---|---|
| Lock the whole seat row | No double sale, and no lonely seat from two holds at once | Customers choosing in the same row wait for each other for a moment |
| Work out expiry from `expires_at` | An expired hold frees its seats at once, with no worker | Each seat check also reads the hold |
| Plain SQL instead of an ORM | The locks are easy to see and check | More code by hand |
| Limits, prices and offers in the database | They can change without a code change | More tables and queries |
| PostgreSQL's first-start script instead of a migration tool | One command, no extra package | A later migration does not reach an existing database by itself |

## Tests

| Cases | Status |
|---|---|
| TC-01 to TC-12, TC-14, TC-15 | Automated and passing |
| TC-13 | The refund amounts pass. Cancelling a paid booking is not built |
| TC-16 to TC-22 | Not built |

TC-05, TC-06 and TC-07 use parallel connections to a real PostgreSQL. All three fail when the row lock is removed, so they do test the lock.

## What is unfinished

**Not built**

- **Part B:** cancelling a paid booking and putting its seats back on sale
- **Part C:** bookings, payments, webhooks, tickets and the fake gateway. The `bookings` and `booking_seats` tables exist, but no code uses them. The six seed bookings (B1 to B6) are not in the database, but their prices are worked out in [ANSWERS.md](ANSWERS.md)
- **Part D:** the user interface and live updates
- **Part E:** login, roles and the limit on creating holds
- **Part F:** reports, and the command that creates 200,000 bookings
- **Part G:** the code review (`REVIEW.md`)
- **Documents:** `PERFORMANCE.md`, D5 and the seat map screenshots. In [DECISIONS.md](DECISIONS.md), C3, C4, D3, D4, D6 and D7 are plans, because those parts are not built
- Redis, the worker and the web app are not in `docker compose up`, because nothing uses them yet

**Known problems in what is built**

- An id that is not a number in `GET /events/:id` gives `500` instead of `400`.
- A `409` lists seat ids, not names such as `C-1`.
- `POST /holds` has no automated test over HTTP. The tests call the service behind it.
- I have not tried a second venue.

**What I would build next:** turn a hold into a booking priced at the time of the hold, then the signed webhook that marks it as paid exactly once.