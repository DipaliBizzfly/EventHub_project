const pool = require('./src/db/pool');

async function seedNotifications() {
  try {
    console.log('Seeding demo notifications...');

    // 1. Get Organizer and Participants
    const orgRes = await pool.query("SELECT id FROM users WHERE role = 'organizer' LIMIT 1");
    const partRes = await pool.query("SELECT id FROM users WHERE role = 'participant' ORDER BY id ASC");
    const eventRes = await pool.query("SELECT id FROM events ORDER BY id ASC LIMIT 5");

    if (orgRes.rows.length === 0) {
      console.log('No organizer found.');
      return;
    }

    const organizerId = orgRes.rows[0].id;
    const participants = partRes.rows;
    const events = eventRes.rows;

    const event1Id = events[0] ? events[0].id : null;
    const event2Id = events[1] ? events[1].id : null;

    // 2. Organizer Demo Notifications (Requested 5 items)
    const orgNotifications = [
      {
        recipient_id: organizerId,
        type: 'registration',
        title: 'New participant registered for your event',
        message: 'Alice Johnson has successfully registered for Global Tech Summit 2028.',
        event_id: event1Id,
        is_read: false,
        created_at: new Date(Date.now() - 1000 * 60 * 15) // 15 mins ago
      },
      {
        recipient_id: organizerId,
        type: 'event_update',
        title: 'Your event registration has been updated',
        message: 'The registration deadline and seating capacity settings were updated.',
        event_id: event1Id,
        is_read: false,
        created_at: new Date(Date.now() - 1000 * 60 * 60 * 2) // 2 hours ago
      },
      {
        recipient_id: organizerId,
        type: 'reminder',
        title: 'An upcoming event is approaching',
        message: 'Reminder: Live Web Architecture Workshop begins tomorrow at 6:00 AM.',
        event_id: event2Id,
        is_read: false,
        created_at: new Date(Date.now() - 1000 * 60 * 60 * 5) // 5 hours ago
      },
      {
        recipient_id: organizerId,
        type: 'cancellation',
        title: 'An event registration has been cancelled',
        message: 'Bob Smith cancelled their ticket registration. The reserved seat has been released.',
        event_id: event1Id,
        is_read: true,
        created_at: new Date(Date.now() - 1000 * 60 * 60 * 24) // 1 day ago
      },
      {
        recipient_id: organizerId,
        type: 'system',
        title: 'Your event has been successfully created',
        message: 'Global Tech Summit 2028 is published and now open for participant registrations.',
        event_id: event1Id,
        is_read: true,
        created_at: new Date(Date.now() - 1000 * 60 * 60 * 48) // 2 days ago
      }
    ];

    for (const notif of orgNotifications) {
      await pool.query(
        `INSERT INTO notifications (recipient_id, type, title, message, event_id, is_read, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [notif.recipient_id, notif.type, notif.title, notif.message, notif.event_id, notif.is_read, notif.created_at]
      );
    }

    // 3. Participant Demo Notifications (Requested 5 items for all participants)
    for (const p of participants) {
      const partNotifications = [
        {
          recipient_id: p.id,
          type: 'registration',
          title: 'Your event registration was successful',
          message: 'Your registration for Global Tech Summit 2028 is confirmed! Seat details are in your dashboard.',
          event_id: event1Id,
          is_read: false,
          created_at: new Date(Date.now() - 1000 * 60 * 25) // 25 mins ago
        },
        {
          recipient_id: p.id,
          type: 'reminder',
          title: 'Your registered event is approaching',
          message: 'Don\'t forget: Global Tech Summit 2028 starts soon. Check the venue location details.',
          event_id: event1Id,
          is_read: false,
          created_at: new Date(Date.now() - 1000 * 60 * 60 * 3) // 3 hours ago
        },
        {
          recipient_id: p.id,
          type: 'event_update',
          title: 'Your event details have been updated',
          message: 'The organizer updated the venue address and room schedule for Live Web Architecture Workshop.',
          event_id: event2Id,
          is_read: false,
          created_at: new Date(Date.now() - 1000 * 60 * 60 * 8) // 8 hours ago
        },
        {
          recipient_id: p.id,
          type: 'cancellation',
          title: 'Your event registration has been cancelled',
          message: 'Your registration cancellation was processed. You will no longer receive session alerts.',
          event_id: event1Id,
          is_read: true,
          created_at: new Date(Date.now() - 1000 * 60 * 60 * 30) // 30 hours ago
        },
        {
          recipient_id: p.id,
          type: 'event_cancellation',
          title: 'A registered event has been cancelled by the Organizer',
          message: 'Notice: Traditional Diwali Cultural Meet 2026 was cancelled by the organizer.',
          event_id: event2Id,
          is_read: true,
          created_at: new Date(Date.now() - 1000 * 60 * 60 * 50) // 50 hours ago
        }
      ];

      for (const notif of partNotifications) {
        await pool.query(
          `INSERT INTO notifications (recipient_id, type, title, message, event_id, is_read, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [notif.recipient_id, notif.type, notif.title, notif.message, notif.event_id, notif.is_read, notif.created_at]
        );
      }
    }

    console.log('Successfully seeded demo notifications for Organizer and Participants!');
  } catch (err) {
    console.error('Error seeding notifications:', err);
  } finally {
    pool.end();
  }
}

seedNotifications();
