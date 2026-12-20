\echo 'А. Мои предстоящие брони'
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF)
SELECT id, room_id, starts_at FROM bookings
WHERE user_id = 500 AND status = 'active' AND starts_at > now() ORDER BY starts_at;

\echo 'Б. Расписание аудитории на неделю'
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF)
SELECT id, starts_at, ends_at, title FROM bookings
WHERE room_id = 1500 AND status = 'active' AND starts_at >= now() AND starts_at < now() + interval '7 days'
ORDER BY starts_at;
