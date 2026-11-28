const bcrypt = require('bcryptjs');
const pool = require('./src/db/pool');

async function seedUsersAndSample() {
  // 1. Ensure Participant user exists
  const partHash = await bcrypt.hash('Participant@123', 10);
  const userRes = await pool.query(`
    INSERT INTO users (email, password_hash, role, full_name, mobile_number)
    VALUES ('participant@eventplatform.com', $1, 'participant', 'John Participant', '+1-555-0144')
    ON CONFLICT (email) DO UPDATE SET password_hash = $1
    RETURNING id;
  `, [partHash]);

  const participantId = userRes.rows[0].id;

  // Insert preferences for participant
  await pool.query(`
    INSERT INTO user_preferences (user_id, theme)
    VALUES ($1, 'light')
    ON CONFLICT (user_id) DO NOTHING;
  `, [participantId]);

  // 2. Ensure Organizer user exists with proper hash
  const orgHash = await bcrypt.hash('Organizer@123', 10);
  const orgRes = await pool.query(`
    INSERT INTO users (email, password_hash, role, full_name, mobile_number)
    VALUES ('organizer@eventplatform.com', $1, 'organizer', 'Lead Event Organizer', '+91-9876543210')
    ON CONFLICT (email) DO UPDATE SET password_hash = $1
    RETURNING id;
  `, [orgHash]);

  const organizerId = orgRes.rows[0].id;

  // 3. Add sample events for Organizer Overview to showcase the 5 cards with actual numbers
  const eventCount = await pool.query('SELECT count(*) FROM events WHERE organizer_id = $1', [organizerId]);
  if (parseInt(eventCount.rows[0].count) === 0) {
    // Upcoming event
    await pool.query(`
      INSERT INTO events (organizer_id, title, description, event_type, event_date, start_time, end_time, registration_deadline, venue_name, city, capacity, active_registrations, status)
      VALUES ($1, 'Global Tech Summit 2026', 'Annual conference showcasing AI and cloud technologies.', 'Conference', '2026-12-15', '09:00:00', '17:00:00', '2026-12-10 23:59:59+00', 'Grand Hall A', 'San Francisco', 100, 15, 'upcoming')
    `, [organizerId]);

    // Running event (today)
    const today = new Date().toISOString().split('T')[0];
    await pool.query(`
      INSERT INTO events (organizer_id, title, description, event_type, event_date, start_time, end_time, registration_deadline, venue_name, city, capacity, active_registrations, status)
      VALUES ($1, 'Live Web Architecture Workshop', 'Hands-on practical session on scalable systems.', 'Workshop', $2, '08:00:00', '20:00:00', NOW(), 'Lab Room 3', 'Online', 50, 42, 'running')
    `, [organizerId, today]);

    // Ended event
    await pool.query(`
      INSERT INTO events (organizer_id, title, description, event_type, event_date, start_time, end_time, registration_deadline, venue_name, city, capacity, active_registrations, status)
      VALUES ($1, 'DevOps Bootcamp Spring', 'Intensive 2-day hands-on Docker and Kubernetes.', 'Training', '2026-10-01', '10:00:00', '16:00:00', '2026-09-28 23:59:59+00', 'Tech Park Block B', 'New York', 30, 30, 'ended')
    `, [organizerId]);

    // Activity log entry
    await pool.query(`
      INSERT INTO activity_history (user_id, action_type, description)
      VALUES ($1, 'EVENT_CREATION', 'Published 3 initial demonstration events')
    `, [organizerId]);

    // Add a notification for organizer
    await pool.query(`
      INSERT INTO notifications (recipient_id, type, title, message)
      VALUES ($1, 'registration_success', 'New Registration Received', 'John Participant has registered for Global Tech Summit 2026.')
    `, [organizerId]);
  }

  console.log('Seed check complete: Default users and sample records confirmed.');
  process.exit(0);
}

seedUsersAndSample().catch(err => {
  console.error(err);
  process.exit(1);
});
