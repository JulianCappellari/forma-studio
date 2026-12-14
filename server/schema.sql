CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS services (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('cut','color','care','style')),
  description TEXT NOT NULL,
  duration INTEGER NOT NULL CHECK (duration BETWEEN 15 AND 300 AND duration % 15 = 0),
  price INTEGER NOT NULL CHECK (price BETWEEN 0 AND 100000000),
  active INTEGER NOT NULL CHECK (active IN (0, 1))
) STRICT;

CREATE TABLE IF NOT EXISTS staff (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  tone TEXT NOT NULL CHECK (tone IN ('sage','lilac','sand','rose')),
  days TEXT NOT NULL,
  opens INTEGER NOT NULL,
  closes INTEGER NOT NULL,
  break_start INTEGER,
  break_end INTEGER,
  active INTEGER NOT NULL CHECK (active IN (0, 1)),
  CHECK (opens >= 0 AND closes <= 1440 AND opens < closes),
  CHECK ((break_start IS NULL AND break_end IS NULL) OR
    (break_start IS NOT NULL AND break_end IS NOT NULL AND
    break_start >= opens AND break_end <= closes AND break_start < break_end))
) STRICT;

CREATE TABLE IF NOT EXISTS staff_services (
  staff_id TEXT NOT NULL REFERENCES staff(id),
  service_id TEXT NOT NULL REFERENCES services(id),
  PRIMARY KEY (staff_id, service_id)
) STRICT;

CREATE TABLE IF NOT EXISTS clients (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  created_at TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS appointments (
  id TEXT PRIMARY KEY,
  client_id TEXT NOT NULL REFERENCES clients(id),
  staff_id TEXT NOT NULL REFERENCES staff(id),
  service_id TEXT NOT NULL REFERENCES services(id),
  service_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('cut','color','care','style')),
  service_price INTEGER NOT NULL,
  day TEXT NOT NULL,
  start INTEGER NOT NULL,
  end INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('confirmed','pending','completed','cancelled','no-show')),
  source TEXT NOT NULL CHECK (source IN ('desk','online')),
  note TEXT NOT NULL,
  request_key TEXT UNIQUE,
  request_hash TEXT,
  receipt TEXT,
  created_at TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  CHECK (start >= 0 AND end <= 1440 AND start < end)
) STRICT;

CREATE INDEX IF NOT EXISTS appointments_calendar ON appointments(day, staff_id, start, end);
CREATE INDEX IF NOT EXISTS appointments_client ON appointments(client_id, day DESC);

CREATE TRIGGER IF NOT EXISTS prevent_overlap_on_insert
BEFORE INSERT ON appointments
WHEN NEW.status != 'cancelled' AND EXISTS (
  SELECT 1 FROM appointments AS a
  WHERE a.staff_id = NEW.staff_id AND a.day = NEW.day AND a.status != 'cancelled'
    AND a.start < NEW.end AND a.end > NEW.start
)
BEGIN
  SELECT RAISE(ABORT, 'appointment_overlap');
END;

CREATE TRIGGER IF NOT EXISTS prevent_overlap_on_update
BEFORE UPDATE OF staff_id, day, start, end, status ON appointments
WHEN NEW.status != 'cancelled' AND EXISTS (
  SELECT 1 FROM appointments AS a
  WHERE a.id != OLD.id AND a.staff_id = NEW.staff_id AND a.day = NEW.day AND a.status != 'cancelled'
    AND a.start < NEW.end AND a.end > NEW.start
)
BEGIN
  SELECT RAISE(ABORT, 'appointment_overlap');
END;

CREATE TABLE IF NOT EXISTS sessions (
  digest TEXT PRIMARY KEY,
  expires INTEGER NOT NULL
) STRICT;
