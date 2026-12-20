\set ON_ERROR_STOP 0
\echo '1. Бронь, пересекающаяся с активной бронью той же аудитории'
INSERT INTO bookings (room_id, user_id, title, starts_at, ends_at)
SELECT room_id, 3, 'Пересечение', starts_at + interval '15 minutes', ends_at + interval '15 minutes'
FROM bookings WHERE status = 'active' ORDER BY id LIMIT 1;
\echo '2. Бронь на 10 часов'
INSERT INTO bookings (room_id, user_id, title, starts_at, ends_at) VALUES (1, 3, 'Марафон', now() + interval '1 day', now() + interval '1 day 10 hours');
\echo '3. Код аудитории не по формату'
INSERT INTO rooms (code, building, floor, capacity) VALUES ('аудитория 5', 'A', 1, 20);
\echo '4. Удаление оборудования, установленного в аудиториях'
DELETE FROM equipment WHERE id = 1;
\echo '5. Неизвестная роль'
INSERT INTO users (email, password_hash, role) VALUES ('x@roombook.local', 'x', 'superuser');
\echo '6. Отменённая бронь не мешает новой на то же время'
BEGIN;
UPDATE bookings SET status = 'cancelled' WHERE id = (SELECT id FROM bookings WHERE status = 'active' ORDER BY id LIMIT 1);
INSERT INTO bookings (room_id, user_id, title, starts_at, ends_at)
SELECT room_id, 3, 'Новая на освободившееся время', starts_at, ends_at FROM bookings WHERE id = (SELECT min(id) FROM bookings WHERE title <> 'Новая на освободившееся время' AND status = 'cancelled');
SELECT 'вставлено без ошибки' AS result;
ROLLBACK;
