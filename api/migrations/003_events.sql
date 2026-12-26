CREATE TABLE users (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email text NOT NULL UNIQUE,
    password_hash text NOT NULL,
    role text NOT NULL CHECK (
        role IN ('customer', 'organizer')
    )
);

CREATE TABLE events (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    venue_id BIGINT NOT NULL REFERENCES venues (id),
    organizer_id BIGINT NOT NULL REFERENCES users (id),
    name text NOT NULL,
    starts_at timestamptz NOT NULL,
    max_seats_per_booking int NOT NULL CHECK (max_seats_per_booking > 0),
    hold_minutes int NOT NULL CHECK (hold_minutes > 0)
)