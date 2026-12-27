INSERT INTO
    event_fees (
        event_id,
        service_fee_percent,
        service_fee_min_poisha,
        service_fee_max_poisha,
        vat_percent
    )
SELECT id, 2.5, 4000, 15000, 5
FROM events
WHERE name = 'Dhaka Winter Concert';

INSERT INTO
    early_birds (event_id, percent, ends_at)
SELECT id, 12, '2027-01-01 00:00+06'
FROM events
WHERE name = 'Dhaka Winter Concert';

INSERT INTO
    early_bird_sections (event_id, section_id)
SELECT e.id, s.id
FROM events e
    JOIN sections s ON s.venue_id = e.venue_id
WHERE
    e.name = 'Dhaka Winter Concert'
    AND s.name IN ('GOLD', 'SILVER');

INSERT INTO
    group_discounts (event_id, min_seats, percent)
SELECT id, 4, 8
FROM events
WHERE name = 'Dhaka Winter Concert';

INSERT INTO
    coupons (
        event_id,
        code,
        percent,
        max_discount_poisha,
        min_subtotal_poisha,
        ends_at
    )
SELECT id, 'STAGE15', 15, 60000, 500000, '2027-01-10 00:00+06'
FROM events
WHERE name = 'Dhaka Winter Concert';

INSERT INTO
    refund_tiers (event_id, min_hours, percent)
SELECT e.id, t.min_hours, t.percent
FROM events e
    CROSS JOIN (VALUES (72, 90), (24, 50)) AS t (min_hours, percent)
WHERE
    e.name = 'Dhaka Winter Concert';