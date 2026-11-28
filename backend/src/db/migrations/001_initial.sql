-- ============================================================
-- Event Registration Platform - Initial Schema Migration
-- ============================================================

-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- USERS
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id              SERIAL PRIMARY KEY,
  email           VARCHAR(255) UNIQUE NOT NULL,
  password_hash   VARCHAR(255) NOT NULL,
  role            VARCHAR(20) NOT NULL CHECK (role IN ('organizer', 'participant')),
  full_name       VARCHAR(255) NOT NULL,
  mobile_number   VARCHAR(30),
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- USER PREFERENCES (Theme/Appearance)
-- ============================================================
CREATE TABLE IF NOT EXISTS user_preferences (
  user_id         INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  theme           VARCHAR(20) NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'dark', 'system')),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- EVENTS
-- ============================================================
CREATE TABLE IF NOT EXISTS events (
  id                      SERIAL PRIMARY KEY,
  organizer_id            INTEGER NOT NULL REFERENCES users(id),
  title                   VARCHAR(255) NOT NULL,
  description             TEXT,
  event_type              VARCHAR(100),
  event_date              DATE NOT NULL,
  start_time              TIME NOT NULL,
  end_time                TIME NOT NULL,
  registration_deadline   TIMESTAMPTZ NOT NULL,
  location                VARCHAR(255),
  venue_name              VARCHAR(255),
  full_address            TEXT,
  city                    VARCHAR(100),
  capacity                INTEGER NOT NULL CHECK (capacity > 0),
  active_registrations    INTEGER NOT NULL DEFAULT 0 CHECK (active_registrations >= 0),
  status                  VARCHAR(30) NOT NULL DEFAULT 'upcoming'
                            CHECK (status IN ('upcoming', 'running', 'ended', 'cancelled')),
  reminder_enabled        BOOLEAN NOT NULL DEFAULT FALSE,
  money_collection_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  amount_per_person       NUMERIC(10,2),
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_capacity_not_exceeded CHECK (active_registrations <= capacity),
  CONSTRAINT chk_money_amount CHECK (
    (money_collection_enabled = FALSE) OR
    (money_collection_enabled = TRUE AND amount_per_person IS NOT NULL AND amount_per_person > 0)
  )
);

CREATE INDEX IF NOT EXISTS idx_events_status ON events(status);
CREATE INDEX IF NOT EXISTS idx_events_organizer ON events(organizer_id);
CREATE INDEX IF NOT EXISTS idx_events_event_date ON events(event_date);

-- ============================================================
-- REGISTRATIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS registrations (
  id                  SERIAL PRIMARY KEY,
  event_id            INTEGER NOT NULL REFERENCES events(id),
  participant_id      INTEGER NOT NULL REFERENCES users(id),
  status              VARCHAR(30) NOT NULL DEFAULT 'active'
                        CHECK (status IN ('active', 'cancelled')),
  -- Snapshot of participant data at time of registration
  snapshot_name       VARCHAR(255) NOT NULL,
  snapshot_email      VARCHAR(255) NOT NULL,
  snapshot_mobile     VARCHAR(30),
  registered_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  cancelled_at        TIMESTAMPTZ,
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Only one ACTIVE registration per participant per event
CREATE UNIQUE INDEX IF NOT EXISTS idx_reg_active_unique
  ON registrations(event_id, participant_id)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_reg_participant ON registrations(participant_id);
CREATE INDEX IF NOT EXISTS idx_reg_event ON registrations(event_id);

-- ============================================================
-- ATTENDANCE
-- ============================================================
CREATE TABLE IF NOT EXISTS attendance (
  id              SERIAL PRIMARY KEY,
  registration_id INTEGER UNIQUE NOT NULL REFERENCES registrations(id),
  event_id        INTEGER NOT NULL REFERENCES events(id),
  participant_id  INTEGER NOT NULL REFERENCES users(id),
  status          VARCHAR(20) NOT NULL DEFAULT 'not_attended'
                    CHECK (status IN ('attended', 'not_attended')),
  marked_at       TIMESTAMPTZ,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_attendance_event ON attendance(event_id);

-- ============================================================
-- SUBSCRIPTIONS (new-event notifications)
-- ============================================================
CREATE TABLE IF NOT EXISTS subscriptions (
  user_id         INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  is_subscribed   BOOLEAN NOT NULL DEFAULT FALSE,
  subscribed_at   TIMESTAMPTZ,
  unsubscribed_at TIMESTAMPTZ,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- NOTIFICATIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS notifications (
  id              SERIAL PRIMARY KEY,
  recipient_id    INTEGER NOT NULL REFERENCES users(id),
  type            VARCHAR(60) NOT NULL,
  title           VARCHAR(255) NOT NULL,
  message         TEXT NOT NULL,
  event_id        INTEGER REFERENCES events(id),
  registration_id INTEGER REFERENCES registrations(id),
  is_read         BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notif_recipient ON notifications(recipient_id);
CREATE INDEX IF NOT EXISTS idx_notif_unread ON notifications(recipient_id, is_read) WHERE is_read = FALSE;

-- ============================================================
-- ACTIVITY HISTORY
-- ============================================================
CREATE TABLE IF NOT EXISTS activity_history (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id),
  action_type VARCHAR(80) NOT NULL,
  description TEXT NOT NULL,
  event_id    INTEGER REFERENCES events(id),
  metadata    JSONB,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_user ON activity_history(user_id);
CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_history(created_at DESC);

-- ============================================================
-- FEEDBACK
-- ============================================================
CREATE TABLE IF NOT EXISTS feedback (
  id              SERIAL PRIMARY KEY,
  event_id        INTEGER NOT NULL REFERENCES events(id),
  participant_id  INTEGER NOT NULL REFERENCES users(id),
  content         TEXT,
  rating          SMALLINT CHECK (rating >= 1 AND rating <= 5),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_feedback_event ON feedback(event_id);

-- ============================================================
-- SEED: Default Organizer Account
-- Password: Organizer@123
-- ============================================================
INSERT INTO users (email, password_hash, role, full_name, mobile_number)
VALUES (
  'organizer@eventplatform.com',
  '$2a$10$rOHIFpKFmTfSvwV.MHMoJeSjV4eJG3fvMcF7iqJW47M8O8wW5yXiG',
  'organizer',
  'Event Organizer',
  '+91-9000000000'
) ON CONFLICT (email) DO NOTHING;

-- Insert default preferences for organizer
INSERT INTO user_preferences (user_id, theme)
SELECT id, 'light' FROM users WHERE email = 'organizer@eventplatform.com'
ON CONFLICT (user_id) DO NOTHING;

-- ============================================================
-- Auto-update timestamps trigger
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOR t IN SELECT unnest(ARRAY['users','events','registrations','attendance','subscriptions','user_preferences','activity_history']) LOOP
    EXECUTE format('
      DROP TRIGGER IF EXISTS trg_%s_updated ON %s;
      CREATE TRIGGER trg_%s_updated
      BEFORE UPDATE ON %s
      FOR EACH ROW EXECUTE FUNCTION update_updated_at();
    ', t, t, t, t);
  END LOOP;
END $$;
