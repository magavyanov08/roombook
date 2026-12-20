BEGIN;

CREATE EXTENSION IF NOT EXISTS btree_gist;

DROP TABLE IF EXISTS bookings, room_equipment, rooms, equipment, profiles, users, departments CASCADE;

CREATE TABLE departments (
    id    integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name  varchar(120) NOT NULL,
    CONSTRAINT departments_name_not_blank CHECK (btrim(name) <> '')
);
CREATE UNIQUE INDEX departments_name_unique ON departments (lower(name));

CREATE TABLE users (
    id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email          varchar(254) NOT NULL,
    password_hash  varchar(255) NOT NULL,
    role           varchar(20) NOT NULL DEFAULT 'employee',
    is_active      boolean NOT NULL DEFAULT true,
    department_id  integer REFERENCES departments (id) ON DELETE RESTRICT,
    created_at     timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT users_email_format CHECK (email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
    CONSTRAINT users_role_valid CHECK (role IN ('employee', 'admin'))
);
CREATE UNIQUE INDEX users_email_unique ON users (lower(email));
CREATE INDEX users_department_id_idx ON users (department_id);

CREATE TABLE profiles (
    user_id    bigint PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    full_name  varchar(120) NOT NULL,
    position   varchar(120) NOT NULL DEFAULT '',
    phone      varchar(20),
    CONSTRAINT profiles_full_name_not_blank CHECK (btrim(full_name) <> ''),
    CONSTRAINT profiles_phone_format CHECK (phone ~ '^\+?[0-9]{10,15}$')
);

CREATE TABLE equipment (
    id    smallint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name  varchar(80) NOT NULL,
    CONSTRAINT equipment_name_not_blank CHECK (btrim(name) <> '')
);
CREATE UNIQUE INDEX equipment_name_unique ON equipment (lower(name));

CREATE TABLE rooms (
    id             integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code           varchar(12) NOT NULL UNIQUE,
    building       varchar(20) NOT NULL,
    floor          smallint NOT NULL,
    capacity       smallint NOT NULL,
    department_id  integer REFERENCES departments (id) ON DELETE SET NULL,
    description    text NOT NULL DEFAULT '',
    is_active      boolean NOT NULL DEFAULT true,
    CONSTRAINT rooms_code_format CHECK (code ~ '^[A-ZА-ЯЁ]{1,3}-[0-9]{2,4}[A-ZА-ЯЁ]?$'),
    CONSTRAINT rooms_floor_range CHECK (floor BETWEEN -2 AND 30),
    CONSTRAINT rooms_capacity_range CHECK (capacity BETWEEN 1 AND 500),
    CONSTRAINT rooms_description_length CHECK (char_length(description) <= 1000)
);
CREATE INDEX rooms_department_id_idx ON rooms (department_id);

CREATE TABLE room_equipment (
    room_id       integer NOT NULL REFERENCES rooms (id) ON DELETE CASCADE,
    equipment_id  smallint NOT NULL REFERENCES equipment (id) ON DELETE RESTRICT,
    quantity      smallint NOT NULL DEFAULT 1,
    PRIMARY KEY (room_id, equipment_id),
    CONSTRAINT room_equipment_quantity_positive CHECK (quantity BETWEEN 1 AND 200)
);
CREATE INDEX room_equipment_equipment_id_idx ON room_equipment (equipment_id);

CREATE TABLE bookings (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    room_id     integer NOT NULL REFERENCES rooms (id) ON DELETE RESTRICT,
    user_id     bigint NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
    title       varchar(200) NOT NULL,
    starts_at   timestamptz NOT NULL,
    ends_at     timestamptz NOT NULL,
    status      varchar(12) NOT NULL DEFAULT 'active',
    created_at  timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT bookings_title_not_blank CHECK (btrim(title) <> ''),
    CONSTRAINT bookings_ends_after_start CHECK (ends_at > starts_at),
    CONSTRAINT bookings_duration_range CHECK (ends_at - starts_at BETWEEN interval '15 minutes' AND interval '8 hours'),
    CONSTRAINT bookings_status_valid CHECK (status IN ('active', 'cancelled')),
    CONSTRAINT bookings_no_overlap EXCLUDE USING gist (room_id WITH =, tstzrange(starts_at, ends_at) WITH &&)
        WHERE (status = 'active')
);
CREATE INDEX bookings_user_id_idx ON bookings (user_id);
CREATE INDEX bookings_room_period_idx ON bookings (room_id, starts_at);

COMMIT;
