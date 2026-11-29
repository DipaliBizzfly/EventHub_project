const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const express = require('express');
const cors = require('cors');
const cron = require('node-cron');
const fs = require('fs');
const crypto = require('crypto');
const pool = require('./db/pool');
const errorHandler = require('./middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 3001;

async function refreshEventStatuses() {
  const result = await pool.query(`
    WITH scheduled_events AS (
      SELECT id,
        event_date + start_time AS starts_at,
        event_date + end_time + CASE
          WHEN end_time < start_time THEN INTERVAL '1 day'
          ELSE INTERVAL '0 day'
        END AS ends_at
      FROM events
      WHERE status <> 'cancelled'
    ), calculated_statuses AS (
      SELECT id,
        CASE
          WHEN ends_at <= LOCALTIMESTAMP THEN 'ended'
          WHEN starts_at <= LOCALTIMESTAMP THEN 'running'
          ELSE 'upcoming'
        END AS status
      FROM scheduled_events
    )
    UPDATE events AS e
    SET status = c.status, updated_at = NOW()
    FROM calculated_statuses AS c
    WHERE e.id = c.id
      AND e.status IS DISTINCT FROM c.status
  `);
  if (result.rowCount > 0) {
    console.log(`Refreshed status for ${result.rowCount} event(s).`);
  }
}

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json());

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/organizer', require('./routes/organizer'));
app.use('/api/participant', require('./routes/participant'));
app.use('/api/receptionist', require('./routes/receptionist'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Error handler (must be last)
app.use(errorHandler);

// Run pending migrations and start server
async function runMigrations() {
  const migrationsDir = path.join(__dirname, 'db', 'migrations');
  const files = fs.readdirSync(migrationsDir)
    .filter((file) => /^\d+.*\.sql$/i.test(file))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const client = await pool.connect();
  let lockAcquired = false;

  async function wasAppliedBeforeHistory(file) {
    if (file === '001_initial.sql') {
      const result = await client.query(`
        SELECT
          (SELECT COUNT(*) FROM information_schema.tables
           WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
             AND table_name = ANY($1::text[])) = 9 AS has_tables,
          EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pgcrypto') AS has_extension,
          (SELECT COUNT(*) FROM pg_trigger
           WHERE NOT tgisinternal AND tgname LIKE 'trg_%_updated') = 7 AS has_triggers,
          EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'update_updated_at') AS has_timestamp_function
      `, [[
        'activity_history', 'attendance', 'events', 'feedback', 'notifications',
        'registrations', 'subscriptions', 'user_preferences', 'users',
      ]]);
      return Object.values(result.rows[0]).every(Boolean);
    }

    if (file === '002_part2.sql') {
      const result = await client.query(`
        SELECT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'events'
            AND column_name = 'cancellation_cutoff_enabled'
        ) AS applied
      `);
      return result.rows[0].applied;
    }

    if (file === '003_currency.sql') {
      const result = await client.query(`
        SELECT
          EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'events' AND column_name = 'currency'
          ) AND EXISTS (
            SELECT 1 FROM pg_constraint
            WHERE conname = 'chk_event_currency'
              AND conrelid = 'public.events'::regclass
          ) AS applied
      `);
      return result.rows[0].applied;
    }

    return false;
  }

  try {
    // Serialize startup migrations across multiple backend processes.
    await client.query('SELECT pg_advisory_lock(184521734)');
    lockAcquired = true;
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.eventhub_migrations (
        migration_name TEXT PRIMARY KEY,
        checksum TEXT NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    for (const file of files) {
      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
      const checksum = crypto.createHash('sha256').update(sql).digest('hex');

      await client.query('BEGIN');
      try {
        const recorded = await client.query(
          'SELECT checksum FROM public.eventhub_migrations WHERE migration_name = $1 FOR UPDATE',
          [file]
        );

        if (recorded.rows.length > 0) {
          if (recorded.rows[0].checksum !== checksum) {
            throw new Error(`Applied migration ${file} has changed; refusing to run it again`);
          }
          await client.query('COMMIT');
          console.log(`Migration already applied: ${file}`);
          continue;
        }

        // Bootstrap history for databases migrated before the history table existed.
        if (await wasAppliedBeforeHistory(file)) {
          await client.query(
            'INSERT INTO public.eventhub_migrations (migration_name, checksum) VALUES ($1, $2)',
            [file, checksum]
          );
          await client.query('COMMIT');
          console.log(`Recorded existing migration: ${file}`);
          continue;
        }

        await client.query(sql);
        await client.query(
          'INSERT INTO public.eventhub_migrations (migration_name, checksum) VALUES ($1, $2)',
          [file, checksum]
        );
        await client.query('COMMIT');
        console.log(`Migration applied: ${file}`);
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
    }
  } catch (err) {
    console.error('Migration error:', err.message);
    throw err;
  } finally {
    try {
      if (lockAcquired) {
        await client.query('SELECT pg_advisory_unlock(184521734)');
      }
    } finally {
      client.release();
    }
  }
}

async function start() {
  try {
    await pool.query('SELECT 1');
    console.log('PostgreSQL connected');

    await runMigrations();

    await refreshEventStatuses();
    cron.schedule('* * * * *', () => {
      refreshEventStatuses().catch((err) => {
        console.error('Failed to refresh event statuses:', err.message);
      });
    });

    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

start();
