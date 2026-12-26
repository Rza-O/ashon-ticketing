CREATE TABLE seat_rows (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    section_id BIGINT NOT NULL REFERENCES sections (id),
    label text NOT NULL,
    UNIQUE (section_id, label)
);

CREATE TABLE seats (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    seat_row_id BIGINT NOT NULL REFERENCES seat_rows (id),
    number INT NOT NULL,
    UNIQUE (seat_row_id, number)
);