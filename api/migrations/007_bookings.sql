CREATE TABLE bookings (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hold_id BIGINT NOT NULL UNIQUE REFERENCES holds (id),
    payment_ref TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL CHECK (status IN ('pending', 'paid')),
    gross_poisha INT NOT NULL CHECK (gross_poisha >= 0),
    early_bird_poisha INT NOT NULL CHECK (early_bird_poisha >= 0),
    discount_name TEXT NOT NULL CHECK (
        discount_name IN ('GROUP', 'COUPON', 'NONE')
    ),
    discount_poisha INT NOT NULL CHECK (discount_poisha >= 0),
    service_fee_poisha INT NOT NULL CHECK (service_fee_poisha >= 0),
    vat_poisha INT NOT NULL CHECK (vat_poisha >= 0),
    payable_poisha INT NOT NULL CHECK (payable_poisha >= 0),
    created_at timestamptz NOT NULL,
    paid_at timestamptz
);

CREATE TABLE booking_seats (
    booking_id BIGINT NOT NULL REFERENCES bookings (id),
    seat_id BIGINT NOT NULL REFERENCES seats (id),
    net_price_poisha INT NOT NULL CHECK (net_price_poisha >= 0),
    PRIMARY KEY (booking_id, seat_id)
);