CREATE TABLE holds (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users (id),
    event_id BIGINT NOT NULL REFERENCES events (id),
    idempotency_key TEXT NOT NULL,
    created_at timestamptz NOT NULL,
    expires_at timestamptz NOT NULL CHECK (expires_at > created_at),
    UNIQUE (user_id, idempotency_key)
);

CREATE TABLE event_seats (
    event_id BIGINT NOT NULL REFERENCES events (id),
    seat_id BIGINT NOT NULL REFERENCES seats (id),
    hold_id BIGINT REFERENCES holds (id),
    PRIMARY KEY (event_id, seat_id)
);

CREATE TABLE hold_seats (
    hold_id BIGINT NOT NULL REFERENCES holds (id),
    seat_id BIGINT NOT NULL REFERENCES seats (id),
    PRIMARY KEY (hold_id, seat_id)
);