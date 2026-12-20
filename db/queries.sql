\echo '1. Главный экран: свободные аудитории на 30+ мест с проектором на завтра 10:00–11:30'
SELECT r.code, r.building, r.capacity, string_agg(e.name, ', ' ORDER BY e.name) AS equipment
FROM rooms r
JOIN room_equipment re ON re.room_id = r.id
JOIN equipment e ON e.id = re.equipment_id
WHERE r.is_active AND r.capacity >= 30
  AND EXISTS (SELECT 1 FROM room_equipment x WHERE x.room_id = r.id AND x.equipment_id = 1)
  AND NOT EXISTS (
      SELECT 1 FROM bookings b
      WHERE b.room_id = r.id AND b.status = 'active'
        AND tstzrange(b.starts_at, b.ends_at) && tstzrange(
            ((current_date + 1) + time '10:00') AT TIME ZONE 'Asia/Almaty',
            ((current_date + 1) + time '11:30') AT TIME ZONE 'Asia/Almaty'))
GROUP BY r.id
ORDER BY r.capacity, r.code;

\echo '2. Расписание самой загруженной аудитории на две недели'
SELECT b.starts_at AT TIME ZONE 'Asia/Almaty' AS starts, b.ends_at AT TIME ZONE 'Asia/Almaty' AS ends, b.title, p.full_name
FROM bookings b
JOIN profiles p ON p.user_id = b.user_id
WHERE b.status = 'active'
  AND b.room_id = (SELECT room_id FROM bookings WHERE status = 'active' AND starts_at > now()
                   GROUP BY room_id ORDER BY count(*) DESC, room_id LIMIT 1)
  AND b.starts_at < now() + interval '14 days' AND b.ends_at > now()
ORDER BY b.starts_at;

\echo '3. Мои предстоящие брони'
SELECT b.id, r.code, b.title, b.starts_at AT TIME ZONE 'Asia/Almaty' AS starts
FROM bookings b JOIN rooms r ON r.id = b.room_id
WHERE b.user_id = 3 AND b.status = 'active' AND b.starts_at > now()
ORDER BY b.starts_at;

\echo '4. Загрузка аудиторий за 30 дней (часы)'
SELECT r.code, round(coalesce(sum(extract(epoch FROM b.ends_at - b.starts_at)) / 3600, 0), 1) AS hours, count(b.id) AS bookings
FROM rooms r
LEFT JOIN bookings b ON b.room_id = r.id AND b.status = 'active' AND b.starts_at > now() - interval '30 days'
GROUP BY r.id
ORDER BY hours DESC, r.code
LIMIT 10;

\echo '5. Подразделения: сотрудники, закреплённые аудитории, брони'
SELECT d.name,
       (SELECT count(*) FROM users u WHERE u.department_id = d.id) AS employees,
       (SELECT count(*) FROM rooms r WHERE r.department_id = d.id) AS rooms,
       (SELECT count(*) FROM bookings b JOIN users u ON u.id = b.user_id WHERE u.department_id = d.id) AS bookings
FROM departments d
ORDER BY bookings DESC;

\echo '6. Оборудование: в скольких аудиториях и сколько единиц'
SELECT e.name, count(re.room_id) AS rooms, coalesce(sum(re.quantity), 0) AS units
FROM equipment e LEFT JOIN room_equipment re ON re.equipment_id = e.id
GROUP BY e.id ORDER BY rooms DESC;

\echo '7. Доля отменённых броней по сотрудникам'
SELECT p.full_name, count(*) AS total, count(*) FILTER (WHERE b.status = 'cancelled') AS cancelled
FROM bookings b JOIN profiles p ON p.user_id = b.user_id
GROUP BY p.full_name HAVING count(*) > 2 ORDER BY cancelled DESC, total DESC;

\echo '8. Пагинация каталога: 2-я страница по 6, по вместимости'
SELECT r.id, r.code, r.capacity, count(*) OVER () AS total
FROM rooms r WHERE r.is_active ORDER BY r.capacity, r.code LIMIT 6 OFFSET 6;
