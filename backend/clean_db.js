const bcrypt = require('bcryptjs');
const pool = require('./src/db/pool');

async function cleanDatabase() {
  console.log('--- PURGING ALL DUMMY AND TEST DATA ---');

  // Clear in correct foreign key order:
  // 1. notifications reference registrations & events
  await pool.query('DELETE FROM notifications');
  // 2. attendance references registrations & events
  await pool.query('DELETE FROM attendance');
  // 3. registrations reference events
  await pool.query('DELETE FROM registrations');
  // 4. feedback references events
  await pool.query('DELETE FROM feedback');
  // 5. activity_history references events
  await pool.query('DELETE FROM activity_history');
  // 6. events
  await pool.query('DELETE FROM events');

  // 7. Delete test participant accounts created during automated testing
  await pool.query("DELETE FROM users WHERE email NOT IN ('organizer@eventplatform.com', 'participant@eventplatform.com')");

  // 8. Reset primary key identity sequences
  await pool.query('ALTER SEQUENCE events_id_seq RESTART WITH 1');
  await pool.query('ALTER SEQUENCE registrations_id_seq RESTART WITH 1');
  await pool.query('ALTER SEQUENCE attendance_id_seq RESTART WITH 1');
  await pool.query('ALTER SEQUENCE notifications_id_seq RESTART WITH 1');
  await pool.query('ALTER SEQUENCE activity_history_id_seq RESTART WITH 1');

  // 9. Clean up seeded organizer and participant
  const orgHash = await bcrypt.hash('Organizer@123', 10);
  await pool.query(`
    INSERT INTO users (email, password_hash, role, full_name, mobile_number)
    VALUES ('organizer@eventplatform.com', $1, 'organizer', 'Event Organizer', '+91-9000000000')
    ON CONFLICT (email) DO UPDATE SET 
      password_hash = $1,
      full_name = 'Event Organizer',
      mobile_number = '+91-9000000000';
  `, [orgHash]);

  const partHash = await bcrypt.hash('Participant@123', 10);
  await pool.query(`
    INSERT INTO users (email, password_hash, role, full_name, mobile_number)
    VALUES ('participant@eventplatform.com', $1, 'participant', 'John Participant', '+1-555-0100')
    ON CONFLICT (email) DO UPDATE SET 
      password_hash = $1,
      full_name = 'John Participant',
      mobile_number = '+1-555-0100';
  `, [partHash]);

  // Ensure default preferences
  await pool.query(`
    INSERT INTO user_preferences (user_id, theme)
    SELECT id, 'light' FROM users
    ON CONFLICT (user_id) DO UPDATE SET theme = 'light';
  `);

  console.log('--- DATABASE CLEAN COMPLETE ---');
  const counts = await pool.query(`
    SELECT 
      (SELECT count(*) FROM events) AS events_count,
      (SELECT count(*) FROM registrations) AS registrations_count,
      (SELECT count(*) FROM attendance) AS attendance_count,
      (SELECT count(*) FROM notifications) AS notifications_count,
      (SELECT count(*) FROM activity_history) AS activity_count,
      (SELECT count(*) FROM users) AS users_count;
  `);
  console.log('Current Database Counts:', counts.rows[0]);
  process.exit(0);
}

cleanDatabase().catch(err => {
  console.error(err);
  process.exit(1);
});
