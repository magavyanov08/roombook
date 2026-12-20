\echo 'Синтетика: 2000 аудиторий, 1000 сотрудников, 500 000 броней без пересечений'
INSERT INTO rooms (code, building, floor, capacity)
SELECT 'Z-' || lpad(n::text, 4, '0'), 'Z', 1 + n % 10, 10 + n % 200 FROM generate_series(1, 2000) AS n;
INSERT INTO users (email, password_hash) SELECT 'bench' || n || '@roombook.local', 'x' FROM generate_series(1, 1000) AS n;
INSERT INTO bookings (room_id, user_id, title, starts_at, ends_at, status)
SELECT r.id, 13 + (s * 7 + r.id) % 1000, 'Синтетическая бронь',
       date_trunc('day', now()) - interval '10 days' + s * interval '2 hours',
       date_trunc('day', now()) - interval '10 days' + s * interval '2 hours' + interval '90 minutes',
       CASE WHEN s % 17 = 0 THEN 'cancelled' ELSE 'active' END
FROM rooms r CROSS JOIN generate_series(0, 249) AS s
WHERE r.code LIKE 'Z-%';
ANALYZE;
