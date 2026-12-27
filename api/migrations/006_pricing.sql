CREATE TABLE event_fees (
    event_id BIGINT PRIMARY KEY REFERENCES events (id),
    service_fee_percent NUMERIC(5, 2) NOT NULL CHECK (service_fee_percent BETWEEN 0 AND 100),
    service_fee_min_poisha INT NOT NULL CHECK (service_fee_min_poisha >= 0),
    service_fee_max_poisha INT NOT NULL CHECK (service_fee_max_poisha >= service_fee_min_poisha),
    vat_percent NUMERIC(5, 2) NOT NULL CHECK (vat_percent BETWEEN 0 AND 100)
);

CREATE TABLE early_birds (
    event_id BIGINT PRIMARY KEY REFERENCES events (id),
    percent NUMERIC(5, 2) NOT NULL CHECK (percent BETWEEN 0 AND 100),
    ends_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE early_bird_sections (
    event_id BIGINT NOT NULL REFERENCES early_birds (event_id),
    section_id BIGINT NOT NULL,
    PRIMARY KEY (event_id, section_id),
    FOREIGN KEY (event_id, section_id) REFERENCES event_sections (event_id, section_id)
);

CREATE TABLE group_discounts (
    event_id BIGINT PRIMARY KEY REFERENCES events (id),
    min_seats INT NOT NULL CHECK (min_seats > 0),
    percent NUMERIC(5, 2) NOT NULL CHECK (percent BETWEEN 0 AND 100)
);

CREATE TABLE coupons (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_id BIGINT NOT NULL REFERENCES events (id),
    code TEXT NOT NULL,
    percent NUMERIC(5, 2) NOT NULL CHECK (percent BETWEEN 0 AND 100),
    max_discount_poisha INT NOT NULL CHECK (max_discount_poisha >= 0),
    min_subtotal_poisha INT NOT NULL CHECK (min_subtotal_poisha >= 0),
    ends_at TIMESTAMPTZ NOT NULL,
    UNIQUE (event_id, code)
);

CREATE TABLE refund_tiers (
    event_id BIGINT NOT NULL REFERENCES events (id),
    min_hours INT NOT NULL CHECK (min_hours >= 0),
    percent NUMERIC(5, 2) NOT NULL CHECK (percent BETWEEN 0 AND 100),
    PRIMARY KEY (event_id, min_hours)
);