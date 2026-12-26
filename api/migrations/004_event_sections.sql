CREATE TABLE event_sections (
    event_id BIGINT NOT NULL REFERENCES events (id),
    section_id BIGINT NOT NULL REFERENCES sections (id),
    price_poisha int NOT NULL CHECK (price_poisha >= 0),
    PRIMARY KEY (event_id, section_id)
);

CREATE TABLE event_rows (
    event_id BIGINT NOT NULL REFERENCES events (id),
    seat_row_id BIGINT NOT NULL REFERENCES seat_rows (id),
    PRIMARY KEY (event_id, seat_row_id)
);