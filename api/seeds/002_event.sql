INSERT INTO
    users (email, password_hash, role)
VALUES (
        'organizer@example.com',
        'not-set-yet',
        'organizer'
    );

INSERT INTO
    events (
        venue_id,
        organizer_id,
        name,
        starts_at,
        max_seats_per_booking,
        hold_minutes
    )
SELECT v.id, u.id, 'Dhaka Winter Concert', '2027-01-15 19:00+06', 6, 8
FROM venues v
    CROSS JOIN users u
WHERE
    v.name = 'Dhaka Concert Hall'
    AND u.email = 'organizer@example.com';

INSERT INTO
    event_sections (
        event_id,
        section_id,
        price_poisha
    )
SELECT e.id, s.id, p.price
FROM events e
    JOIN sections s ON s.venue_id = e.venue_id
    JOIN (
        VALUES ('VIP', 350000), ('GOLD', 225000), ('SILVER', 127500)
    ) AS p (section, price) ON p.section = s.name
WHERE
    e.name = 'Dhaka Winter Concert';

INSERT INTO
    event_rows (event_id, seat_row_id)
SELECT e.id, sr.id
FROM
    events e
    JOIN sections s ON s.venue_id = e.venue_id
    JOIN seat_rows sr ON sr.section_id = s.id
WHERE
    e.name = 'Dhaka Winter Concert';

INSERT INTO
    event_seats (event_id, seat_id)
SELECT e.id, st.id
FROM
    events e
    JOIN sections s ON s.venue_id = e.venue_id
    JOIN seat_rows sr ON sr.section_id = s.id
    JOIN seats st ON st.seat_row_id = sr.id
WHERE
    e.name = 'Dhaka Winter Concert';

INSERT INTO
    users (email, password_hash, role)
VALUES (
        'customer@example.com',
        'not-set-yet',
        'customer'
    );
