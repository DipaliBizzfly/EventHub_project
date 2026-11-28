const bcrypt = require('bcryptjs');
const pool = require('./src/db/pool');

async function seedUsers() {
  console.log('Seeding users and test data...');

  // 1. Organizer Account
  const orgHash = await bcrypt.hash('Organizer@123', 10);
  const orgRes = await pool.query(`
    INSERT INTO users (email, password_hash, role, full_name, mobile_number)
    VALUES ('organizer@eventplatform.com', $1, 'organizer', 'Lead Event Organizer', '+91-9876543210')
    ON CONFLICT (email) DO UPDATE SET password_hash = $1, role = 'organizer'
    RETURNING id;
  `, [orgHash]);
  const organizerId = orgRes.rows[0].id;

  await pool.query(`
    INSERT INTO user_preferences (user_id, theme)
    VALUES ($1, 'light')
    ON CONFLICT (user_id) DO NOTHING;
  `, [organizerId]);

  // 2. Participant Accounts (4 participants)
  const participants = [
    { email: 'participant@eventplatform.com', name: 'John Participant', phone: '+1-555-0144' },
    { email: 'alice@eventplatform.com', name: 'Alice Smith', phone: '+1-555-0145' },
    { email: 'bob@eventplatform.com', name: 'Bob Jones', phone: '+1-555-0146' },
    { email: 'charlie@eventplatform.com', name: 'Charlie Brown', phone: '+1-555-0147' },
  ];

  const partHash = await bcrypt.hash('Participant@123', 10);

  for (const part of participants) {
    const pRes = await pool.query(`
      INSERT INTO users (email, password_hash, role, full_name, mobile_number)
      VALUES ($1, $2, 'participant', $3, $4)
      ON CONFLICT (email) DO UPDATE SET password_hash = $2, role = 'participant'
      RETURNING id;
    `, [part.email, partHash, part.name, part.phone]);

    await pool.query(`
      INSERT INTO user_preferences (user_id, theme)
      VALUES ($1, 'light')
      ON CONFLICT (user_id) DO NOTHING;
    `, [pRes.rows[0].id]);
  }

  // 3. Sample Events
  const eventCount = await pool.query('SELECT count(*) FROM events WHERE organizer_id = $1', [organizerId]);
  if (parseInt(eventCount.rows[0].count) === 0) {
    await pool.query(`
      INSERT INTO events (organizer_id, title, description, event_type, event_date, start_time, end_time, registration_deadline, venue_name, city, capacity, active_registrations, status, currency, amount_per_person, money_collection_enabled)
      VALUES ($1, 'Global Tech Summit 2026', 'Annual conference showcasing AI and cloud technologies.', 'Conference', '2026-12-15', '09:00:00', '17:00:00', '2026-12-10 23:59:59+00', 'Grand Hall A', 'San Francisco', 100, 1, 'upcoming', 'USD', 25.00, true)
    `, [organizerId]);

    const today = new Date().toISOString().split('T')[0];
    await pool.query(`
      INSERT INTO events (organizer_id, title, description, event_type, event_date, start_time, end_time, registration_deadline, venue_name, city, capacity, active_registrations, status, currency)
      VALUES ($1, 'Live Web Architecture Workshop', 'Hands-on practical session on scalable systems.', 'Workshop', $2, '08:00:00', '20:00:00', NOW() + INTERVAL '1 day', 'Lab Room 3', 'Online', 50, 0, 'running', 'USD')
    `, [organizerId, today]);

    await pool.query(`
      INSERT INTO events (organizer_id, title, description, event_type, event_date, start_time, end_time, registration_deadline, venue_name, city, capacity, active_registrations, status, currency)
      VALUES ($1, 'DevOps Bootcamp Spring', 'Intensive hands-on Docker and Kubernetes.', 'Training', '2026-10-01', '10:00:00', '16:00:00', '2026-09-28 23:59:59+00', 'Tech Park Block B', 'New York', 30, 0, 'ended', 'USD')
    `, [organizerId]);

    await pool.query(`
      INSERT INTO activity_history (user_id, action_type, description)
      VALUES ($1, 'EVENT_CREATION', 'Published demonstration events')
    `, [organizerId]);
  }

  console.log('✓ Seeding complete: 1 Organizer and 4 Participants created successfully.');
  process.exit(0);
}

seedUsers().catch(err => {
  console.error('Seeding error:', err);
  process.exit(1);
});
