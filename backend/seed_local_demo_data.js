/*
 * Add interconnected EventHub demo data to a local PostgreSQL development DB.
 * Usage: node seed_local_demo_data.js --seed-local-demo-data
 * This script only inserts demo-prefixed/owned rows; it never deletes or
 * overwrites existing account data.
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const pool = require('./src/db/pool');

const PREFIX = '[DEMO]';
const organizerEmail = 'demo.organizer@eventhub.local';
const participantAccounts = [
  ['demo.participant1@eventhub.local', 'Aarav Sharma', '+91-90000-01001'],
  ['demo.participant2@eventhub.local', 'Ananya Patel', '+91-90000-01002'],
  ['demo.participant3@eventhub.local', 'Rohan Mehta', '+91-90000-01003'],
  ['demo.participant4@eventhub.local', 'Isha Desai', '+91-90000-01004'],
  ['demo.participant5@eventhub.local', 'Kabir Rao', '+91-90000-01005'],
];

const dateOnly = (date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
const addDays = (base, days) => { const result = new Date(base); result.setDate(result.getDate() + days); return result; };
const withTime = (date, hour = 18) => { const result = new Date(date); result.setHours(hour, 0, 0, 0); return result; };

const eventTemplates = [
  { title: 'Annual Technology Summit 2026', type: 'Conference', city: 'Pune', days: 18, deadline: 7, capacity: 120, registrations: 12 },
  { title: 'Startup Innovation Conference', type: 'Conference', city: 'Mumbai', days: 32, deadline: 24, capacity: 90, registrations: 18 },
  { title: 'Digital Marketing Workshop', type: 'Workshop', city: 'Bengaluru', days: 11, deadline: 4, capacity: 45, registrations: 19 },
  { title: 'Business Leadership Meetup', type: 'Networking', city: 'Delhi', days: 44, deadline: 36, capacity: 60, registrations: 21 },
  { title: 'Web Development Bootcamp', type: 'Workshop', city: 'Hyderabad', days: 9, deadline: 2, capacity: 5, registrations: 30 },
  { title: 'Pune Cultural Festival', type: 'Festival', city: 'Pune', days: 16, deadline: -2, capacity: 200, registrations: 25 },
  { title: 'Product Design Masterclass', type: 'Workshop', city: 'Mumbai', days: 23, deadline: 15, capacity: 50, registrations: 14 },
  { title: 'Entrepreneurship Seminar', type: 'Seminar', city: 'Bengaluru', days: 57, deadline: 49, capacity: 75, registrations: 17 },
  { title: 'Annual Garba Celebration', type: 'Festival', city: 'Delhi', days: 13, deadline: 6, capacity: 180, registrations: 54 },
  { title: 'Cloud & AI Developer Day', type: 'Conference', city: 'Hyderabad', days: 28, deadline: 20, capacity: 100, registrations: 31 },
  { title: 'Women in Business Forum', type: 'Networking', city: 'Pune', days: 38, deadline: 30, capacity: 80, registrations: 26 },
  { title: 'Community Photography Walk', type: 'Community', city: 'Mumbai', days: 6, deadline: 1, capacity: 35, registrations: 11 },
  { title: 'Leadership Roundtable', type: 'Networking', city: 'Bengaluru', days: 72, deadline: 64, capacity: 40, registrations: 40 },
  { title: 'Personal Finance Essentials', type: 'Seminar', city: 'Delhi', days: -14, deadline: -25, capacity: 65, registrations: 22, status: 'ended' },
  { title: 'Design Systems Conference', type: 'Conference', city: 'Hyderabad', days: -45, deadline: -58, capacity: 100, registrations: 42, status: 'ended' },
  { title: 'Monsoon Makers Market', type: 'Festival', city: 'Pune', days: 21, deadline: 13, capacity: 150, registrations: 28, status: 'cancelled' },
  { title: 'Data Analytics Bootcamp', type: 'Workshop', city: 'Mumbai', days: 10, deadline: 3, capacity: 55, registrations: 17, status: 'running' },
  { title: 'Product Leaders Social', type: 'Networking', city: 'Bengaluru', days: 0, deadline: -1, capacity: 70, registrations: 33, status: 'running' },
];

async function ensureUser(client, email, name, phone, role, credentials) {
  const found = await client.query('SELECT id, role FROM users WHERE email = $1', [email]);
  if (found.rowCount) {
    if (found.rows[0].role !== role) throw new Error(`Existing demo email ${email} has an unexpected role; no records were changed.`);
    return Number(found.rows[0].id);
  }
  const password = crypto.randomBytes(15).toString('base64url');
  const hash = await bcrypt.hash(password, 12);
  const inserted = await client.query(
    `INSERT INTO users (email, password_hash, role, full_name, mobile_number)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [email, hash, role, name, phone]
  );
  const id = Number(inserted.rows[0].id);
  await client.query('INSERT INTO user_preferences (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING', [id]);
  credentials.push({ email, password });
  return id;
}

async function main() {
  if (!process.argv.includes('--seed-local-demo-data')) {
    throw new Error('Refusing to run without --seed-local-demo-data.');
  }
  if (String(process.env.NODE_ENV || '').toLowerCase() === 'production') {
    throw new Error('Refusing to seed when NODE_ENV=production.');
  }

  const client = await pool.connect();
  const newCredentials = [];
  try {
    const target = await client.query(`
      SELECT current_database() AS database_name,
             inet_server_addr()::text AS server_address,
             current_setting('server_version') AS server_version
    `);
    const db = target.rows[0];
    const host = String(process.env.DB_HOST || '127.0.0.1').toLowerCase();
    const serverAddress = db.server_address ? db.server_address.split('/')[0] : null;
    if (!['127.0.0.1', 'localhost', '::1'].includes(host) || !['127.0.0.1', '::1', null].includes(serverAddress)) {
      throw new Error('Refusing to seed: PostgreSQL server must be loopback/local.');
    }
    if (/prod(uction)?/i.test(db.database_name)) throw new Error('Refusing to seed a database whose name indicates production.');

    await client.query('BEGIN');
    const organizerId = await ensureUser(client, organizerEmail, 'EventHub Demo Organizer', '+91-90000-01000', 'organizer', newCredentials);
    const participantIds = [];
    for (const [email, name, phone] of participantAccounts) {
      participantIds.push(await ensureUser(client, email, name, phone, 'participant', newCredentials));
    }

    const now = new Date();
    const eventIds = [];
    for (let index = 0; index < eventTemplates.length; index += 1) {
      const template = eventTemplates[index];
      const eventDate = addDays(now, template.days);
      const deadline = withTime(addDays(now, template.deadline), 18);
      const status = template.status || 'upcoming';
      const venue = `${template.city} ${['Convention Centre', 'Innovation Hub', 'Cultural Hall'][index % 3]}`;
      const existing = await client.query(
        'SELECT id FROM events WHERE organizer_id = $1 AND title = $2',
        [organizerId, `${PREFIX} ${template.title}`]
      );
      let eventId;
      if (existing.rowCount) {
        eventId = Number(existing.rows[0].id);
        if (template.title === 'Web Development Bootcamp') {
          const activeCount = await client.query("SELECT COUNT(*)::int AS count FROM registrations WHERE event_id = $1 AND status = 'active'", [eventId]);
          if (activeCount.rows[0].count > template.capacity) {
            throw new Error('The demo bootcamp has more active registrations than the requested full capacity; no changes were committed.');
          }
          await client.query('UPDATE events SET capacity = $1 WHERE id = $2', [template.capacity, eventId]);
        }
      } else {
        const result = await client.query(`
          INSERT INTO events (
            organizer_id, title, description, event_type, event_date, start_time, end_time,
            registration_deadline, location, venue_name, full_address, city, capacity,
            status, reminder_enabled, money_collection_enabled, cancellation_cutoff_enabled
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13,
            $14, TRUE, FALSE, TRUE
          ) RETURNING id`,
        [organizerId, `${PREFIX} ${template.title}`, `Demo event for validating EventHub workflows. ${template.title} brings the local community together for practical sessions and networking.`, template.type, dateOnly(eventDate), '10:00', '16:00', deadline, venue, venue, `${venue}, ${template.city}`, template.city, template.capacity, status]);
        eventId = Number(result.rows[0].id);
      }
      eventIds.push(eventId);

      for (let regIndex = 0; regIndex < template.registrations; regIndex += 1) {
        const participantId = participantIds[regIndex % participantIds.length];
        const participant = await client.query('SELECT full_name, email, mobile_number FROM users WHERE id = $1', [participantId]);
        const person = participant.rows[0];
        const cancelled = status === 'cancelled' && regIndex % 5 === 0;
        const regStatus = cancelled ? 'cancelled' : 'active';
        const exists = await client.query(
          `SELECT id FROM registrations WHERE event_id = $1 AND participant_id = $2 AND status = $3 LIMIT 1`,
          [eventId, participantId, regStatus]
        );
        let registrationId;
        if (exists.rowCount) {
          registrationId = Number(exists.rows[0].id);
        } else {
          const registeredAt = withTime(addDays(now, Math.min(template.deadline - 2, -1)), 11);
          const reg = await client.query(`
            INSERT INTO registrations (event_id, participant_id, status, snapshot_name, snapshot_email, snapshot_mobile, registered_at, cancelled_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
          [eventId, participantId, regStatus, person.full_name, person.email, person.mobile_number, registeredAt,
            cancelled ? withTime(addDays(now, -1), 12) : null]);
          registrationId = Number(reg.rows[0].id);
        }

        if (status === 'ended' && regStatus === 'active') {
          const attended = regIndex % 4 !== 0;
          await client.query(`
            INSERT INTO attendance (registration_id, event_id, participant_id, status, marked_at)
            VALUES ($1, $2, $3, $4, $5)
            ON CONFLICT (registration_id) DO NOTHING`,
          [registrationId, eventId, participantId, attended ? 'attended' : 'not_attended', attended ? withTime(eventDate, 16) : null]);
          if (attended && regIndex % 3 === 0) {
            await client.query(`
              INSERT INTO feedback (event_id, participant_id, content, rating)
              SELECT $1, $2, $3, $4 WHERE NOT EXISTS (
                SELECT 1 FROM feedback WHERE event_id = $1 AND participant_id = $2 AND content = $3
              )`, [eventId, participantId, `${PREFIX} Enjoyed the event and learned a lot.`, 5]);
          }
        }

        const notice = `${PREFIX} ${regStatus === 'active' ? 'Registration confirmed' : 'Registration cancelled'} for ${template.title}.`;
        await client.query(`
          INSERT INTO notifications (recipient_id, type, title, message, event_id, registration_id, is_read, created_at)
          SELECT $1, $2, $3, $4, $5, $6, $7, $8
          WHERE NOT EXISTS (SELECT 1 FROM notifications WHERE recipient_id = $1 AND event_id = $5 AND registration_id = $6 AND message = $4)`,
        [participantId, cancelled ? 'registration_cancelled' : 'registration_confirmed', cancelled ? 'Registration cancelled' : 'Registration confirmed', notice, eventId, registrationId, regIndex % 2 === 0, withTime(addDays(now, -Math.min(5, regIndex)), 13)]);
      }

      await client.query(`
        INSERT INTO activity_history (user_id, action_type, description, event_id, metadata)
        SELECT $1, $2, $3, $4, $5::jsonb
        WHERE NOT EXISTS (SELECT 1 FROM activity_history WHERE user_id = $1 AND event_id = $4 AND description = $3)`,
      [organizerId, status === 'cancelled' ? 'EVENT_CANCELLED' : 'EVENT_CREATED', `${PREFIX} ${status === 'cancelled' ? 'Cancelled' : 'Created'} ${template.title}`, eventId, JSON.stringify({ source: 'local_demo_seed', status })]);

      await client.query(`
        INSERT INTO notifications (recipient_id, type, title, message, event_id, is_read, created_at)
        SELECT $1, $2, $3, $4, $5, $6, $7
        WHERE NOT EXISTS (SELECT 1 FROM notifications WHERE recipient_id = $1 AND event_id = $5 AND message = $4)`,
      [organizerId, status === 'cancelled' ? 'event_cancelled' : 'event_update', status === 'cancelled' ? 'Event cancelled' : 'Event activity', `${PREFIX} ${template.registrations} demo registrations recorded for ${template.title}.`, eventId, index % 2 === 0, withTime(addDays(now, -Math.min(7, index)), 14)]);
    }

    // Keep the denormalized counter on demo-owned records consistent with real registration rows.
    await client.query(`
      UPDATE events e SET active_registrations = (
        SELECT COUNT(*)::int FROM registrations r WHERE r.event_id = e.id AND r.status = 'active'
      ) WHERE e.organizer_id = $1 AND e.title LIKE $2`, [organizerId, `${PREFIX} %`]);

    for (const participantId of participantIds) {
      await client.query('INSERT INTO subscriptions (user_id, is_subscribed, subscribed_at) VALUES ($1, TRUE, NOW()) ON CONFLICT (user_id) DO NOTHING', [participantId]);
    }

    await client.query('COMMIT');
    const summary = await client.query(`
      SELECT (SELECT COUNT(*) FROM events WHERE organizer_id = $1 AND title LIKE $2) AS events,
             (SELECT COUNT(*) FROM registrations r JOIN events e ON e.id = r.event_id WHERE e.organizer_id = $1 AND e.title LIKE $2) AS registrations,
             (SELECT COUNT(*) FROM notifications n JOIN events e ON e.id = n.event_id WHERE e.organizer_id = $1 AND e.title LIKE $2) AS notifications,
             (SELECT COUNT(*) FROM activity_history a JOIN events e ON e.id = a.event_id WHERE e.organizer_id = $1 AND e.title LIKE $2) AS activities,
             (SELECT COUNT(*) FROM attendance a JOIN events e ON e.id = a.event_id WHERE e.organizer_id = $1 AND e.title LIKE $2) AS attendance,
             (SELECT COUNT(*) FROM feedback f JOIN events e ON e.id = f.event_id WHERE e.organizer_id = $1 AND e.title LIKE $2) AS feedback`, [organizerId, `${PREFIX} %`]);
    console.log(`Local demo data ready in database "${db.database_name}" (${db.server_version}).`);
    console.log('Demo organizer: demo.organizer@eventhub.local');
    console.log(`Demo participants: ${participantAccounts.map(([email]) => email).join(', ')}`);
    console.log('Demo record totals:', summary.rows[0]);
    if (newCredentials.length) {
      console.log('New demo account temporary passwords (shown only on initial account creation):');
      for (const account of newCredentials) console.log(`${account.email}: ${account.password}`);
    } else {
      console.log('Demo accounts already existed; their credentials were not changed or displayed.');
    }
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch {}
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(`Demo seed failed safely: ${error.message}`);
  process.exitCode = 1;
});
