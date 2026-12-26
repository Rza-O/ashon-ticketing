INSERT INTO venues (name) VALUES ('Dhaka Concert Hall');

INSERT INTO
    sections (venue_id, name)
SELECT v.id, s.name
FROM venues v
    CROSS JOIN (
        VALUES ('VIP'), ('GOLD'), ('SILVER')
    ) AS s (name)
WHERE
    v.name = 'Dhaka Concert Hall';

INSERT INTO
    seat_rows (section_id, label)
SELECT s.id, r.label
FROM (
        VALUES ('VIP', 'A'), ('VIP', 'B'), ('GOLD', 'C'), ('GOLD', 'D'), ('GOLD', 'E'), ('GOLD', 'F'), ('SILVER', 'G'), ('SILVER', 'H'), ('SILVER', 'J'), ('SILVER', 'K'), ('SILVER', 'L'), ('SILVER', 'M')
    ) AS r (section, label)
    JOIN sections s ON s.name = r.section;

INSERT INTO
    seats (seat_row_id, number)
SELECT sr.id, n
FROM (
        VALUES ('VIP', 10),
            ('GOLD', 12),
            ('SILVER', 15)
    ) AS c (section, seat_count)
    JOIN sections s on s.name = c.section
    JOIN seat_rows sr ON sr.section_id = s.id
    CROSS JOIN generate_series(1, c.seat_count) AS n;