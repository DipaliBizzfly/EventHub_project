const express = require('express');
const pool = require('../db/pool');
const { auth, requireParticipant } = require('../middleware/auth');

const router = express.Router();

// GET /api/participant/overview - KPI summary
router.get('/overview', auth, requireParticipant, async (req, res, next) => {
  try {
    const participantId = req.user.id;

    const kpiResult = await pool.query(
      `SELECT
        COUNT(*) FILTER (WHERE r.status = 'active' AND e.status != 'cancelled') AS my_registrations,
        COUNT(*) FILTER (WHERE r.status = 'cancelled') AS cancelled_events,
        COUNT(*) FILTER (
          WHERE r.status = 'active'
          AND a.status = 'attended'
          AND e.status != 'cancelled'
        ) AS completed_events,
        COUNT(*) FILTER (
          WHERE r.status = 'active'
          AND e.status != 'cancelled'
          AND (e.status = 'ended' OR (e.event_date < CURRENT_DATE))
          AND (a.status IS NULL OR a.status = 'not_attended')
        ) AS missed_events
       FROM registrations r
       JOIN events e ON r.event_id = e.id
       LEFT JOIN attendance a ON a.registration_id = r.id
       WHERE r.participant_id = $1`,
      [participantId]
    );

    const kpi = kpiResult.rows[0];
    res.json({
      my_registrations: parseInt(kpi.my_registrations || 0),
      cancelled_events: parseInt(kpi.cancelled_events || 0),
      completed_events: parseInt(kpi.completed_events || 0),
      missed_events: parseInt(kpi.missed_events || 0)
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/participant/events - Browse Events (with currency included)
router.get('/events', auth, requireParticipant, async (req, res, next) => {
  try {
    const { tab = 'open', search, location, venue, event_type, date_from, date_to } = req.query;

    let whereClauses = ["e.status != 'cancelled'"];
    let params = [];
    let paramIdx = 1;

    if (tab === 'open') {
      whereClauses.push("e.status NOT IN ('ended', 'cancelled')");
      whereClauses.push("e.registration_deadline > NOW()");
      whereClauses.push("(e.capacity - e.active_registrations) > 0");
    } else if (tab === 'upcoming') {
      whereClauses.push("e.status = 'upcoming'");
    }

    if (search) {
      whereClauses.push(`e.title ILIKE $${paramIdx++}`);
      params.push(`%${search}%`);
    }
    if (location) {
      whereClauses.push(`(e.city ILIKE $${paramIdx} OR e.location ILIKE $${paramIdx})`);
      params.push(`%${location}%`);
      paramIdx++;
    }
    if (venue) {
      whereClauses.push(`e.venue_name ILIKE $${paramIdx++}`);
      params.push(`%${venue}%`);
    }
    if (event_type) {
      whereClauses.push(`e.event_type ILIKE $${paramIdx++}`);
      params.push(`%${event_type}%`);
    }
    if (date_from) {
      whereClauses.push(`e.event_date >= $${paramIdx++}`);
      params.push(date_from);
    }
    if (date_to) {
      whereClauses.push(`e.event_date <= $${paramIdx++}`);
      params.push(date_to);
    }

    const query = `
      SELECT e.id, e.title, e.description, e.event_type, e.event_date::text AS event_date,
             e.start_time, e.end_time, e.registration_deadline,
             e.venue_name, e.city, e.location, e.full_address,
             e.capacity,
             COALESCE(act.cnt, 0)::int AS active_registrations,
             GREATEST(0, e.capacity - COALESCE(act.cnt, 0))::int AS remaining_seats,
             e.status, e.money_collection_enabled, e.amount_per_person,
             e.currency, e.reminder_enabled, e.cancellation_cutoff_enabled,
             EXISTS(
               SELECT 1 FROM registrations r
               WHERE r.event_id = e.id AND r.participant_id = $${paramIdx} AND r.status = 'active'
             ) AS is_already_registered
      FROM events e
      LEFT JOIN (
        SELECT event_id, COUNT(*) AS cnt
        FROM registrations
        WHERE status = 'active'
        GROUP BY event_id
      ) act ON act.event_id = e.id
      WHERE ${whereClauses.join(' AND ')}
      ORDER BY e.event_date ASC, e.start_time ASC
    `;

    params.push(req.user.id);
    const result = await pool.query(query, params);
    res.json({ events: result.rows });
  } catch (err) {
    next(err);
  }
});

// GET /api/participant/events/:id - Event Details Before Registration
router.get('/events/:id', auth, requireParticipant, async (req, res, next) => {
  try {
    const eventId = req.params.id;
    const result = await pool.query(`
      SELECT e.*,
        (e.capacity - e.active_registrations) AS remaining_seats,
        EXISTS(
          SELECT 1 FROM registrations r
          WHERE r.event_id = e.id AND r.participant_id = $1 AND r.status = 'active'
        ) AS is_already_registered,
        (
          SELECT r.id FROM registrations r
          WHERE r.event_id = e.id AND r.participant_id = $1 AND r.status = 'active'
          LIMIT 1
        ) AS existing_registration_id
      FROM events e
      WHERE e.id = $2
    `, [req.user.id, eventId]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    res.json({ event: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// POST /api/participant/events/:id/register - Register with Concurrency Row-Locking
router.post('/events/:id/register', auth, requireParticipant, async (req, res, next) => {
  const client = await pool.connect();
  try {
    const eventId = req.params.id;
    const participantId = req.user.id;
    const {
      first_name,
      last_name,
      email,
      mobile_number,
      gender,
      organization,
      designation_course,
      special_requirements
    } = req.body;

    if (!first_name || !first_name.trim()) return res.status(400).json({ error: 'First Name is required.' });
    if (!last_name || !last_name.trim()) return res.status(400).json({ error: 'Last Name is required.' });
    if (!email || !email.trim()) return res.status(400).json({ error: 'Email Address is required.' });
    if (!mobile_number || !mobile_number.trim()) return res.status(400).json({ error: 'Mobile Number is required.' });

    const fullName = `${first_name.trim()} ${last_name.trim()}`;

    await client.query('BEGIN');

    // Acquire row-level lock
    const eventLockRes = await client.query(`
      SELECT id, title, capacity, active_registrations, status, registration_deadline, organizer_id
      FROM events
      WHERE id = $1
      FOR UPDATE;
    `, [eventId]);

    if (eventLockRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Event not found.' });
    }

    const event = eventLockRes.rows[0];

    if (event.status === 'cancelled') {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Cannot register. This event has been cancelled.' });
    }

    if (event.status === 'ended') {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Cannot register. This event has already ended.' });
    }

    const now = new Date();
    const deadline = new Date(event.registration_deadline);
    if (now > deadline) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: 'Sorry! The registration deadline has passed. Registration for this event is now closed.'
      });
    }

    const dupCheck = await client.query(`
      SELECT id FROM registrations
      WHERE event_id = $1 AND participant_id = $2 AND status = 'active'
    `, [eventId, participantId]);

    if (dupCheck.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: 'You are already registered for this event. Duplicate registrations are not allowed.'
      });
    }

    // Count actual active registrations directly from registrations table
    const activeCountRes = await client.query(`
      SELECT COUNT(*)::int AS active_count
      FROM registrations
      WHERE event_id = $1 AND status = 'active'
    `, [eventId]);
    const currentActiveCount = activeCountRes.rows[0].active_count;

    if (currentActiveCount >= event.capacity) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: 'Sorry! Seats are full. The registration capacity for this event has been reached.'
      });
    }

    const insertRegRes = await client.query(`
      INSERT INTO registrations (
        event_id, participant_id, status, snapshot_name, snapshot_email, snapshot_mobile
      ) VALUES ($1, $2, 'active', $3, $4, $5)
      RETURNING *;
    `, [eventId, participantId, fullName, email.trim(), mobile_number.trim()]);

    const registration = insertRegRes.rows[0];
    const registrationTimestamp = registration.registered_at; // Exact DB timestamp

    await client.query(`
      INSERT INTO attendance (registration_id, event_id, participant_id, status)
      VALUES ($1, $2, $3, 'not_attended')
      ON CONFLICT (registration_id) DO NOTHING;
    `, [registration.id, eventId, participantId]);

    // Keep events.active_registrations synchronized with actual count
    await client.query(`
      UPDATE events
      SET active_registrations = $1, updated_at = NOW()
      WHERE id = $2;
    `, [currentActiveCount + 1, eventId]);

    // Format IST timestamp for notification message: e.g. "28 November 2026, 11:45 AM"
    const istDateStr = new Date(registrationTimestamp).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });

    // 1. Organizer Notification
    await client.query(`
      INSERT INTO notifications (recipient_id, type, title, message, event_id, registration_id, created_at)
      SELECT $1, 'participant_registration', 'New Participant Registration', $2, $3, $4, $5
      WHERE NOT EXISTS (
        SELECT 1 FROM notifications
        WHERE recipient_id = $1 AND type = 'participant_registration' AND registration_id = $4
      );
    `, [
      event.organizer_id,
      `${fullName} has registered for your event "${event.title}" on ${istDateStr}.`,
      eventId,
      registration.id,
      registrationTimestamp
    ]);

    // 2. Participant Notification (Same exact registration timestamp)
    await client.query(`
      INSERT INTO notifications (recipient_id, type, title, message, event_id, registration_id, created_at)
      SELECT $1, 'registration_success', 'Registration Confirmation', $2, $3, $4, $5
      WHERE NOT EXISTS (
        SELECT 1 FROM notifications
        WHERE recipient_id = $1 AND type = 'registration_success' AND registration_id = $4
      );
    `, [
      participantId,
      `You have successfully registered for "${event.title}".`,
      eventId,
      registration.id,
      registrationTimestamp
    ]);

    // 3. Organizer Recent Activity record
    await client.query(`
      INSERT INTO activity_history (user_id, action_type, description, event_id, created_at)
      VALUES ($1, 'PARTICIPANT_REGISTRATION', $2, $3, $4);
    `, [
      event.organizer_id,
      `${fullName} registered for ${event.title}.`,
      eventId,
      registrationTimestamp
    ]);

    await client.query('COMMIT');
    res.status(201).json({
      success: true,
      message: 'Registration successful!',
      registration
    });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
});

// POST /api/participant/registrations/:id/cancel
router.post('/registrations/:id/cancel', auth, requireParticipant, async (req, res, next) => {
  const client = await pool.connect();
  try {
    const registrationId = req.params.id;
    const participantId = req.user.id;

    await client.query('BEGIN');

    // Lock the event first so this cancellation cannot race an organizer cancellation.
    await client.query(`
      SELECT e.id
      FROM registrations r
      JOIN events e ON e.id = r.event_id
      WHERE r.id = $1 AND r.participant_id = $2
      FOR UPDATE OF e
    `, [registrationId, participantId]);

    const regRes = await client.query(`
      SELECT r.*, e.id AS event_id, e.title AS event_title, e.event_date, e.start_time,
             e.status AS event_status, e.registration_deadline, e.organizer_id,
             e.cancellation_cutoff_enabled,
             ((e.event_date + e.start_time) AT TIME ZONE 'Asia/Kolkata') AS event_start_at,
             ((e.event_date + e.end_time + CASE WHEN e.end_time < e.start_time THEN INTERVAL '1 day' ELSE INTERVAL '0 day' END)
               AT TIME ZONE 'Asia/Kolkata') AS event_end_at
      FROM registrations r
      JOIN events e ON r.event_id = e.id
      WHERE r.id = $1 AND r.participant_id = $2
      FOR UPDATE OF r;
    `, [registrationId, participantId]);

    if (regRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Registration not found or unauthorized.' });
    }

    const reg = regRes.rows[0];

    if (reg.status !== 'active') {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'This registration is already cancelled.' });
    }

    const now = new Date();
    const eventEndDateTime = new Date(reg.event_end_at);
    if (reg.event_status === 'ended' || !Number.isFinite(eventEndDateTime.getTime()) || eventEndDateTime.getTime() <= now.getTime()) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'Cannot cancel. This event has already ended.' });
    }
    if (reg.event_status === 'cancelled') {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'This event was already cancelled by the organizer.' });
    }

    const deadline = new Date(reg.registration_deadline);
    if (now > deadline) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: 'Cancellation blocked: The event registration deadline has already passed.'
      });
    }

    if (reg.cancellation_cutoff_enabled) {
      const eventStartDateTime = new Date(reg.event_start_at);
      const hoursUntilStart = (eventStartDateTime.getTime() - now.getTime()) / (1000 * 60 * 60);

      if (hoursUntilStart < 24) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          error: 'Cancellation blocked: The organizer requires cancellations to be made at least 24 hours before event start.'
        });
      }
    }

    const cancellationResult = await client.query(`
      UPDATE registrations
      SET status = 'cancelled', cancelled_at = NOW(), updated_at = NOW()
      WHERE id = $1 AND participant_id = $2 AND status = 'active'
      RETURNING cancelled_at;
    `, [registrationId, participantId]);

    if (cancellationResult.rowCount !== 1) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: 'This registration is no longer active.' });
    }

    const cancelledAt = cancellationResult.rows[0].cancelled_at;
    const cancellationDateTime = new Date(cancelledAt).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });

    await client.query(`
      UPDATE events
      SET active_registrations = GREATEST(0, active_registrations - 1), updated_at = NOW()
      WHERE id = $1;
    `, [reg.event_id]);

    await client.query(`
      INSERT INTO notifications (recipient_id, type, title, message, event_id, registration_id, created_at)
      SELECT $1, 'participant_cancellation', 'Participant Registration Cancelled', $2, $3, $4, $5
      WHERE NOT EXISTS (
        SELECT 1 FROM notifications
        WHERE recipient_id = $1 AND type = 'participant_cancellation' AND registration_id = $4
      );
    `, [
      reg.organizer_id,
      `${reg.snapshot_name} has cancelled their registration for your event "${reg.event_title}" on ${cancellationDateTime}. One seat has been released.`,
      reg.event_id,
      registrationId,
      cancelledAt
    ]);

    await client.query(`
      INSERT INTO notifications (recipient_id, type, title, message, event_id, registration_id, created_at)
      SELECT $1, 'registration_cancellation', 'Registration Cancellation Confirmation', $2, $3, $4, $5
      WHERE NOT EXISTS (
        SELECT 1 FROM notifications
        WHERE recipient_id = $1 AND type = 'registration_cancellation' AND registration_id = $4
      );
    `, [
      participantId,
      `Your registration for "${reg.event_title}" has been cancelled successfully.`,
      reg.event_id,
      registrationId,
      cancelledAt
    ]);

    await client.query('COMMIT');
    res.json({
      success: true,
      message: 'Registration successfully cancelled. One seat has been released.'
    });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
});

// GET /api/participant/my-registrations
router.get('/my-registrations', auth, requireParticipant, async (req, res, next) => {
  try {
    const { filter, search, status } = req.query;
    const participantId = req.user.id;

    let whereConditions = ['r.participant_id = $1'];
    let params = [participantId];
    let paramIdx = 2;

    if (filter === 'active') {
      whereConditions.push("r.status = 'active' AND e.status != 'cancelled'");
    } else if (filter === 'cancelled') {
      whereConditions.push("r.status = 'cancelled'");
    } else if (filter === 'completed') {
      whereConditions.push("r.status = 'active' AND a.status = 'attended' AND e.status != 'cancelled'");
    } else if (filter === 'missed') {
      whereConditions.push("r.status = 'active' AND e.status != 'cancelled' AND (e.status = 'ended' OR e.event_date < CURRENT_DATE) AND (a.status IS NULL OR a.status = 'not_attended')");
    }

    if (search) {
      whereConditions.push(`(e.title ILIKE $${paramIdx} OR e.venue_name ILIKE $${paramIdx} OR e.city ILIKE $${paramIdx})`);
      params.push(`%${search}%`);
      paramIdx++;
    }

    if (status) {
      if (status === 'cancelled') {
        whereConditions.push("r.status = 'cancelled'");
      } else if (status === 'active') {
        whereConditions.push("r.status = 'active' AND e.status != 'cancelled'");
      }
    }

    const query = `
      SELECT r.id AS registration_id, r.status AS registration_status,
             r.registered_at, r.cancelled_at, r.snapshot_name, r.snapshot_email,
             e.id AS event_id, e.title, e.event_date::text AS event_date, e.start_time, e.end_time,
             ((e.event_date + e.start_time) AT TIME ZONE 'Asia/Kolkata') AS event_start_at,
             ((e.event_date + e.end_time + CASE WHEN e.end_time < e.start_time THEN INTERVAL '1 day' ELSE INTERVAL '0 day' END)
               AT TIME ZONE 'Asia/Kolkata') AS event_end_at,
             e.venue_name, e.city, e.location, e.status AS event_status,
             e.registration_deadline, e.cancellation_cutoff_enabled, e.currency, e.amount_per_person,
             COALESCE(a.status, 'not_attended') AS attendance_status,
             CASE
               WHEN r.status = 'cancelled' THEN 'Registration Cancelled by You'
               WHEN e.status = 'cancelled' THEN 'Event Cancelled by Organizer'
               ELSE 'Active'
             END AS cancellation_origin
      FROM registrations r
      JOIN events e ON r.event_id = e.id
      LEFT JOIN attendance a ON a.registration_id = r.id
      WHERE ${whereConditions.join(' AND ')}
      ORDER BY r.registered_at DESC;
    `;

    const result = await pool.query(query, params);
    res.json({ registrations: result.rows });
  } catch (err) {
    next(err);
  }
});

// GET /api/participant/history
router.get('/history', auth, requireParticipant, async (req, res, next) => {
  try {
    const participantId = req.user.id;
    const result = await pool.query(`
      SELECT r.id AS registration_id, r.status AS registration_status,
             r.registered_at, r.cancelled_at,
             e.id AS event_id, e.title, e.event_date, e.start_time, e.end_time,
             e.venue_name, e.city, e.status AS event_status, e.currency,
             COALESCE(a.status, 'not_attended') AS attendance_status
      FROM registrations r
      JOIN events e ON r.event_id = e.id
      LEFT JOIN attendance a ON a.registration_id = r.id
      WHERE r.participant_id = $1
      ORDER BY e.event_date DESC, r.registered_at DESC;
    `, [participantId]);

    res.json({ history: result.rows });
  } catch (err) {
    next(err);
  }
});

// Notifications endpoints for Participants
router.get('/notifications', auth, requireParticipant, async (req, res, next) => {
  try {
    const [result, unreadResult] = await Promise.all([
      pool.query(
      `SELECT id, type, title, message, event_id, is_read, created_at
       FROM notifications
       WHERE recipient_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [req.user.id]
      ),
      pool.query(
        'SELECT COUNT(*)::int AS unread_count FROM notifications WHERE recipient_id = $1 AND is_read = FALSE',
        [req.user.id]
      )
    ]);
    const unreadCount = unreadResult.rows[0].unread_count;
    res.json({ notifications: result.rows, unread_count: unreadCount });
  } catch (err) {
    next(err);
  }
});

router.patch('/notifications/:id/read', auth, requireParticipant, async (req, res, next) => {
  try {
    await pool.query(
      `UPDATE notifications SET is_read = TRUE WHERE id = $1 AND recipient_id = $2`,
      [req.params.id, req.user.id]
    );
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

router.patch('/notifications/read-all', auth, requireParticipant, async (req, res, next) => {
  try {
    await pool.query(
      `UPDATE notifications SET is_read = TRUE WHERE recipient_id = $1 AND is_read = FALSE`,
      [req.user.id]
    );
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
