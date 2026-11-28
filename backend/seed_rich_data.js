const pool = require('./src/db/pool');
const bcrypt = require('bcryptjs');

async function seedRichData() {
  console.log('Seeding rich demonstration data for History, KPIs, and Notifications...');

  // 1. Get or create Organizer
  const orgRes = await pool.query("SELECT id FROM users WHERE role = 'organizer' LIMIT 1");
  if (orgRes.rows.length === 0) return;
  const orgId = orgRes.rows[0].id;

  // 2. Get participants
  const partRes = await pool.query("SELECT id, full_name, email, mobile_number FROM users WHERE role = 'participant'");
  const participants = partRes.rows;

  // 3. Insert realistic historical ended & cancelled events for Organizer
  const eventsToInsert = [
    {
      title: 'DevOps Bootcamp Spring',
      type: 'Training',
      date: '2026-10-01',
      start: '10:00:00',
      end: '16:00:00',
      venue: 'Tech Park Block B',
      city: 'Pune',
      cap: 30,
      active: 28,
      status: 'ended'
    },
    {
      title: 'Cloud Native Microservices Expo',
      type: 'Conference',
      date: '2026-09-15',
      start: '09:00:00',
      end: '18:00:00',
      venue: 'Grand Hyatt Convention',
      city: 'Mumbai',
      cap: 120,
      active: 110,
      status: 'ended'
    },
    {
      title: 'Full Stack React & Node Workshop',
      type: 'Workshop',
      date: '2026-08-20',
      start: '11:00:00',
      end: '17:00:00',
      venue: 'Silicon Hall',
      city: 'Bangalore',
      cap: 50,
      active: 45,
      status: 'ended'
    },
    {
      title: 'Traditional Diwali Cultural Meet 2026',
      type: 'Traditional',
      date: '2026-11-01',
      start: '18:00:00',
      end: '22:00:00',
      venue: 'Community Grounds',
      city: 'Pune',
      cap: 200,
      active: 0,
      status: 'cancelled'
    },
    {
      title: 'Mobile App Architecture Summit',
      type: 'Conference',
      date: '2026-07-10',
      start: '10:00:00',
      end: '16:00:00',
      venue: 'Cyber City Arena',
      city: 'Hyderabad',
      cap: 80,
      active: 0,
      status: 'cancelled'
    }
  ];

  for (const ev of eventsToInsert) {
    const check = await pool.query("SELECT id FROM events WHERE title = $1", [ev.title]);
    let eventId;
    if (check.rows.length === 0) {
      const ins = await pool.query(`
        INSERT INTO events (
          organizer_id, title, description, event_type, event_date, start_time, end_time,
          registration_deadline, venue_name, city, capacity, active_registrations, status, currency
        ) VALUES (
          $1, $2, 'Comprehensive technical sessions and hands-on demonstrations.', $3, $4, $5, $6,
          NOW() - INTERVAL '10 days', $7, $8, $9, $10, $11, 'USD'
        ) RETURNING id;
      `, [orgId, ev.title, ev.type, ev.date, ev.start, ev.end, ev.venue, ev.city, ev.cap, ev.active, ev.status]);
      eventId = ins.rows[0].id;
    } else {
      eventId = check.rows[0].id;
    }

    // Add registrations and attendance for ended events
    if (ev.status === 'ended' && participants.length > 0) {
      for (let i = 0; i < participants.length; i++) {
        const p = participants[i];
        const regCheck = await pool.query("SELECT id FROM registrations WHERE event_id = $1 AND participant_id = $2", [eventId, p.id]);
        let regId;
        if (regCheck.rows.length === 0) {
          const regIns = await pool.query(`
            INSERT INTO registrations (event_id, participant_id, status, snapshot_name, snapshot_email, snapshot_mobile)
            VALUES ($1, $2, 'active', $3, $4, $5)
            RETURNING id;
          `, [eventId, p.id, p.full_name, p.email, p.mobile_number]);
          regId = regIns.rows[0].id;

          // Attendance (e.g. participant 0 and 1 attended, others not_attended)
          const attStatus = i % 2 === 0 ? 'attended' : 'not_attended';
          await pool.query(`
            INSERT INTO attendance (registration_id, event_id, participant_id, status, marked_at)
            VALUES ($1, $2, $3, $4, NOW())
            ON CONFLICT (registration_id) DO NOTHING;
          `, [regId, eventId, p.id, attStatus]);
        }
      }
    }
  }

  // 4. Seed Notifications for Organizer
  const orgNotifications = [
    { title: 'New Registration Received', message: 'Alice Smith has registered for Global Tech Summit 2026.', type: 'participant_registration' },
    { title: 'Event Milestone Reached', message: 'Your event registration count has reached 50 participants.', type: 'milestone' },
    { title: 'Event Created Successfully', message: 'Live Web Architecture Workshop is now live and published.', type: 'event_creation' },
    { title: 'Registration Cancelled', message: 'Charlie Brown cancelled their registration for DevOps Bootcamp Spring.', type: 'participant_cancellation' },
    { title: 'Upcoming Event Alert', message: 'Global Tech Summit 2026 starts in 24 hours. Review event roster.', type: 'event_reminder' }
  ];

  for (const n of orgNotifications) {
    const check = await pool.query("SELECT id FROM notifications WHERE recipient_id = $1 AND title = $2", [orgId, n.title]);
    if (check.rows.length === 0) {
      await pool.query(`
        INSERT INTO notifications (recipient_id, title, message, type, is_read, created_at)
        VALUES ($1, $2, $3, $4, false, NOW() - INTERVAL '2 hours');
      `, [orgId, n.title, n.message, n.type]);
    }
  }

  // 5. Seed Notifications for Participants
  if (participants.length > 0) {
    const partId = participants[0].id;
    const partNotifications = [
      { title: 'Registration Confirmed', message: 'Your registration for Global Tech Summit 2026 was successful.', type: 'registration_success' },
      { title: 'Event Reminder', message: 'Your registered event "Global Tech Summit 2026" starts tomorrow.', type: 'event_reminder' },
      { title: 'Schedule Update', message: 'An event you registered for has updated venue details.', type: 'event_edit' },
      { title: 'Cancellation Notice', message: 'Your registration for Traditional Diwali Cultural Meet was cancelled.', type: 'cancellation_notice' }
    ];

    for (const n of partNotifications) {
      const check = await pool.query("SELECT id FROM notifications WHERE recipient_id = $1 AND title = $2", [partId, n.title]);
      if (check.rows.length === 0) {
        await pool.query(`
          INSERT INTO notifications (recipient_id, title, message, type, is_read, created_at)
          VALUES ($1, $2, $3, $4, false, NOW() - INTERVAL '3 hours');
        `, [partId, n.title, n.message, n.type]);
      }
    }
  }

  console.log('✓ Rich historical data, attendance logs, and notifications seeded successfully.');
  process.exit(0);
}

seedRichData().catch(err => {
  console.error(err);
  process.exit(1);
});
