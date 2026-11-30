const express = require('express');
const pool = require('../db/pool');
const { auth, requireOrganizer } = require('../middleware/auth');

const router = express.Router();

// GET /api/organizer/overview - Dashboard KPI counts
router.get('/overview', auth, requireOrganizer, async (req, res, next) => {
  try {
    const organizerId = req.user.id;

    // Get event counts by status
    const eventCountsResult = await pool.query(
      `SELECT
        COUNT(*) FILTER (WHERE TRUE) AS total_events,
        COUNT(*) FILTER (
          WHERE status <> 'cancelled'
            AND event_date + start_time > (NOW() AT TIME ZONE 'Asia/Kolkata')
        ) AS upcoming_events,
        COUNT(*) FILTER (
          WHERE status <> 'cancelled'
            AND event_date + start_time <= (NOW() AT TIME ZONE 'Asia/Kolkata')
            AND event_date + end_time + CASE
              WHEN end_time < start_time THEN INTERVAL '1 day'
              ELSE INTERVAL '0 day'
            END > (NOW() AT TIME ZONE 'Asia/Kolkata')
        ) AS running_events,
        COUNT(*) FILTER (
          WHERE status <> 'cancelled'
            AND event_date + end_time + CASE
              WHEN end_time < start_time THEN INTERVAL '1 day'
              ELSE INTERVAL '0 day'
            END <= (NOW() AT TIME ZONE 'Asia/Kolkata')
        ) AS ended_events,
        COUNT(*) FILTER (WHERE status = 'cancelled') AS cancelled_events
       FROM events WHERE organizer_id = $1`,
      [organizerId]
    );

    // Get recent activity (last 10)
    const activityResult = await pool.query(
      `SELECT id, action_type, description, event_id, created_at
       FROM activity_history
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 10`,
      [organizerId]
    );

    const counts = eventCountsResult.rows[0];
    res.json({
      total_events: parseInt(counts.total_events),
      upcoming_events: parseInt(counts.upcoming_events),
      running_events: parseInt(counts.running_events),
      ended_events: parseInt(counts.ended_events),
      cancelled_events: parseInt(counts.cancelled_events),
      recent_activity: activityResult.rows,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/organizer/events - With search and multi-filtering as per Section 1.2
router.get('/events', auth, requireOrganizer, async (req, res, next) => {
  try {
    const { status, search, date_from, date_to, location, event_type } = req.query;
    const organizerId = req.user.id;

    let whereClauses = ['e.organizer_id = $1'];
    let params = [organizerId];
    let paramIdx = 2;

    if (status) {
      if (status === 'running') {
        whereClauses.push(`e.status <> 'cancelled'`);
        whereClauses.push(`e.event_date + e.start_time <= (NOW() AT TIME ZONE 'Asia/Kolkata')`);
        whereClauses.push(`e.event_date + e.end_time + CASE
          WHEN e.end_time < e.start_time THEN INTERVAL '1 day'
          ELSE INTERVAL '0 day'
        END > (NOW() AT TIME ZONE 'Asia/Kolkata')`);
      } else if (status === 'upcoming') {
        whereClauses.push(`e.status <> 'cancelled'`);
        whereClauses.push(`e.event_date + e.start_time > (NOW() AT TIME ZONE 'Asia/Kolkata')`);
      } else if (status === 'ended') {
        whereClauses.push(`e.status <> 'cancelled'`);
        whereClauses.push(`e.event_date + e.end_time + CASE
          WHEN e.end_time < e.start_time THEN INTERVAL '1 day'
          ELSE INTERVAL '0 day'
        END <= (NOW() AT TIME ZONE 'Asia/Kolkata')`);
      } else {
        whereClauses.push(`e.status = $${paramIdx++}`);
        params.push(status);
      }
    } else {
      // Historical events belong in History, not the active Events listing.
      whereClauses.push(`e.status NOT IN ('ended', 'cancelled')`);
    }
    if (search) {
      whereClauses.push(`e.title ILIKE $${paramIdx++}`);
      params.push(`%${search}%`);
    }
    if (date_from) {
      whereClauses.push(`e.event_date >= $${paramIdx++}`);
      params.push(date_from);
    }
    if (date_to) {
      whereClauses.push(`e.event_date <= $${paramIdx++}`);
      params.push(date_to);
    }
    if (location) {
      whereClauses.push(`(e.city ILIKE $${paramIdx} OR e.location ILIKE $${paramIdx} OR e.venue_name ILIKE $${paramIdx})`);
      params.push(`%${location}%`);
      paramIdx++;
    }
    if (event_type) {
      whereClauses.push(`e.event_type ILIKE $${paramIdx++}`);
      params.push(`%${event_type}%`);
    }

    const query = `
      SELECT e.id, e.title, e.description, ${status === 'running' ? "'running'" : status === 'upcoming' ? "'upcoming'" : status === 'ended' ? "'ended'" : 'e.status'} AS status, e.event_date::text AS event_date, e.start_time, e.end_time,
             e.event_type, e.city, e.location, e.venue_name, e.full_address,
             e.capacity, e.active_registrations, e.created_at,
             e.money_collection_enabled, e.amount_per_person, e.currency,
             e.registration_deadline, e.reminder_enabled, e.cancellation_cutoff_enabled
      FROM events e
      WHERE ${whereClauses.join(' AND ')}
      ORDER BY e.event_date DESC, e.start_time DESC
    `;

    const result = await pool.query(query, params);
    res.json({ events: result.rows });
  } catch (err) {
    next(err);
  }
});

// POST /api/organizer/events - Create Event Workflow with Currency Selection
router.post('/events', auth, requireOrganizer, async (req, res, next) => {
  const client = await pool.connect();
  try {
    const {
      title,
      description,
      event_type,
      event_date,
      start_time,
      end_time,
      registration_deadline,
      location,
      venue_name,
      full_address,
      city,
      capacity,
      reminder_enabled,
      enable_money_collection,
      amount_per_person,
      currency,
      cancellation_cutoff_enabled
    } = req.body;

    // Backend validation
    if (!title || !title.trim()) {
      return res.status(400).json({ error: 'Event Title is required.' });
    }
    if (!venue_name || !venue_name.trim()) {
      return res.status(400).json({ error: 'Venue Name is required.' });
    }
    if (!city || !city.trim()) {
      return res.status(400).json({ error: 'City is required.' });
    }
    if (!event_date) {
      return res.status(400).json({ error: 'Event Date is required.' });
    }

    // Date validation: Prevent Organizers from selecting past dates
    const todayStr = new Date().toISOString().split('T')[0];
    const inputDateStr = event_date.split('T')[0];
    if (inputDateStr < todayStr) {
      return res.status(400).json({ error: 'Event Date cannot be in the past. Please select today or a future date.' });
    }

    if (!start_time || !end_time) {
      return res.status(400).json({ error: 'Start Time and End Time are required.' });
    }
    if (!registration_deadline) {
      return res.status(400).json({ error: 'Last Registration Date & Time is required.' });
    }

    // Validate Last Registration Date Against Event Date
    const deadlineDateStr = registration_deadline.split('T')[0];
    if (deadlineDateStr > inputDateStr) {
      return res.status(400).json({
        error: 'Last registration date cannot be later than the event date. Please select a valid date.'
      });
    }

    if (!capacity || parseInt(capacity) <= 0) {
      return res.status(400).json({ error: 'Capacity must be greater than 0.' });
    }
    if (enable_money_collection && (!amount_per_person || parseFloat(amount_per_person) <= 0)) {
      return res.status(400).json({ error: 'Amount per Person is required when Money Collection is enabled.' });
    }

    // Requirement: Prevent Duplicate Event Scheduling at the Same Venue and Time
    const conflictRes = await client.query(`
      SELECT id, title FROM events
      WHERE LOWER(TRIM(venue_name)) = LOWER(TRIM($1))
        AND LOWER(TRIM(city)) = LOWER(TRIM($2))
        AND event_date = $3
        AND status != 'cancelled'
        AND (start_time < $5 AND end_time > $4)
      LIMIT 1;
    `, [venue_name.trim(), city.trim(), event_date, start_time, end_time]);

    if (conflictRes.rows.length > 0) {
      return res.status(400).json({
        error: 'An event is already scheduled at this location and venue for the selected date and time. Please choose a different time or a different location/venue.'
      });
    }

    const selectedCurrency = (currency === 'INR' || currency === 'USD') ? currency : 'USD';

    await client.query('BEGIN');

    const insertQuery = `
      INSERT INTO events (
        organizer_id, title, description, event_type, event_date, start_time, end_time,
        registration_deadline, location, venue_name, full_address, city, capacity,
        reminder_enabled, money_collection_enabled, amount_per_person, currency,
        cancellation_cutoff_enabled, status
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, 'upcoming'
      ) RETURNING *;
    `;

    const values = [
      req.user.id,
      title.trim(),
      description?.trim() || null,
      event_type?.trim() || 'General',
      event_date,
      start_time,
      end_time,
      registration_deadline,
      location?.trim() || null,
      venue_name?.trim() || null,
      full_address?.trim() || null,
      city?.trim() || null,
      parseInt(capacity),
      Boolean(reminder_enabled),
      Boolean(enable_money_collection),
      enable_money_collection ? parseFloat(amount_per_person) : null,
      selectedCurrency,
      cancellation_cutoff_enabled !== undefined ? Boolean(cancellation_cutoff_enabled) : true
    ];

    const eventResult = await client.query(insertQuery, values);
    const createdEvent = eventResult.rows[0];

    // Record in activity_history
    await client.query(`
      INSERT INTO activity_history (user_id, action_type, description, event_id)
      VALUES ($1, 'EVENT_CREATION', $2, $3);
    `, [req.user.id, `Created event "${createdEvent.title}"`, createdEvent.id]);

    await client.query('COMMIT');

    const eventCreatedNotificationSql = `
      INSERT INTO notifications (recipient_id, type, title, message, event_id)
      SELECT $1, 'event_created', 'Event Created Successfully', $2, $3
      WHERE NOT EXISTS (
        SELECT 1 FROM notifications
        WHERE recipient_id = $1 AND type = 'event_created' AND event_id = $3
      )
      RETURNING id;
    `;
    const eventCreatedNotificationValues = [
      req.user.id,
      `Your event "${createdEvent.title}" has been created successfully.`,
      createdEvent.id
    ];

    try {
      await client.query('BEGIN');
      await client.query(eventCreatedNotificationSql, eventCreatedNotificationValues);
      await client.query('COMMIT');
    } catch (notificationError) {
      try { await client.query('ROLLBACK'); } catch (_) {}
      console.error('Event was created, but its organizer notification insert failed; retrying once.', {
        eventId: createdEvent.id,
        organizerId: req.user.id,
        error: notificationError.stack || notificationError.message
      });
      try {
        await pool.query(eventCreatedNotificationSql, eventCreatedNotificationValues);
      } catch (retryError) {
        console.error('Event-created notification retry failed.', {
          eventId: createdEvent.id,
          organizerId: req.user.id,
          error: retryError.stack || retryError.message
        });
      }
    }

    res.status(201).json({ event: createdEvent });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
});

// GET /api/organizer/events/:id - Event Details Screen
router.get('/events/:id', auth, requireOrganizer, async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT e.*, 
        (e.capacity - e.active_registrations) AS available_seats
      FROM events e
      WHERE e.id = $1 AND e.organizer_id = $2
    `, [req.params.id, req.user.id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    res.json({ event: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// PUT /api/organizer/events/:id - Edit Event Workflow
router.put('/events/:id', auth, requireOrganizer, async (req, res, next) => {
  const client = await pool.connect();
  try {
    const eventId = req.params.id;
    const {
      title,
      description,
      event_type,
      event_date,
      start_time,
      end_time,
      registration_deadline,
      location,
      venue_name,
      full_address,
      city,
      capacity,
      reminder_enabled,
      enable_money_collection,
      amount_per_person,
      currency,
      cancellation_cutoff_enabled
    } = req.body;

    // Check event eligibility: open/upcoming events only
    const checkRes = await client.query(
      'SELECT * FROM events WHERE id = $1 AND organizer_id = $2',
      [eventId, req.user.id]
    );

    if (checkRes.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    const currentEvent = checkRes.rows[0];
    if (currentEvent.status === 'ended' || currentEvent.status === 'cancelled') {
      return res.status(400).json({ error: `Cannot edit an event that is ${currentEvent.status}.` });
    }

    if (venue_name && !venue_name.trim()) {
      return res.status(400).json({ error: 'Venue Name is required.' });
    }
    if (city && !city.trim()) {
      return res.status(400).json({ error: 'City is required.' });
    }

    // Validate Last Registration Date Against Event Date if provided
    if (registration_deadline && event_date) {
      const deadlineDateStr = registration_deadline.split('T')[0];
      const eventDateStr = event_date.split('T')[0];
      if (deadlineDateStr > eventDateStr) {
        return res.status(400).json({
          error: 'Last registration date cannot be later than the event date. Please select a valid date.'
        });
      }
    }

    // Duplicate scheduling check excluding the current event ID
    if (venue_name && city && event_date && start_time && end_time) {
      const conflictRes = await client.query(`
        SELECT id, title FROM events
        WHERE id != $1
          AND LOWER(TRIM(venue_name)) = LOWER(TRIM($2))
          AND LOWER(TRIM(city)) = LOWER(TRIM($3))
          AND event_date = $4
          AND status != 'cancelled'
          AND (start_time < $6 AND end_time > $5)
        LIMIT 1;
      `, [eventId, venue_name.trim(), city.trim(), event_date, start_time, end_time]);

      if (conflictRes.rows.length > 0) {
        return res.status(400).json({
          error: 'An event is already scheduled at this location and venue for the selected date and time. Please choose a different time or a different location/venue.'
        });
      }
    }

    if (parseInt(capacity) < currentEvent.active_registrations) {
      return res.status(400).json({
        error: `Capacity cannot be lower than current active registrations (${currentEvent.active_registrations}).`
      });
    }

    const selectedCurrency = (currency === 'INR' || currency === 'USD') ? currency : (currentEvent.currency || 'USD');

    await client.query('BEGIN');

    const updateQuery = `
      UPDATE events SET
        title = $1,
        description = $2,
        event_type = $3,
        event_date = $4,
        start_time = $5,
        end_time = $6,
        registration_deadline = $7,
        location = $8,
        venue_name = $9,
        full_address = $10,
        city = $11,
        capacity = $12,
        reminder_enabled = $13,
        money_collection_enabled = $14,
        amount_per_person = $15,
        currency = $16,
        cancellation_cutoff_enabled = $17,
        updated_at = NOW()
      WHERE id = $18 AND organizer_id = $19
      RETURNING *;
    `;

    const values = [
      title.trim(),
      description?.trim() || null,
      event_type?.trim() || 'General',
      event_date,
      start_time,
      end_time,
      registration_deadline,
      location?.trim() || null,
      venue_name?.trim() || null,
      full_address?.trim() || null,
      city?.trim() || null,
      parseInt(capacity),
      Boolean(reminder_enabled),
      Boolean(enable_money_collection),
      enable_money_collection ? parseFloat(amount_per_person) : null,
      selectedCurrency,
      cancellation_cutoff_enabled !== undefined ? Boolean(cancellation_cutoff_enabled) : true,
      eventId,
      req.user.id
    ];

    const updateRes = await client.query(updateQuery, values);
    const updatedEvent = updateRes.rows[0];

    // Notify registered participants
    const participants = await client.query(`
      SELECT participant_id FROM registrations WHERE event_id = $1 AND status = 'active'
    `, [eventId]);

    for (const p of participants.rows) {
      await client.query(`
        INSERT INTO notifications (recipient_id, type, title, message, event_id)
        VALUES ($1, 'event_edit', 'Event Details Updated', $2, $3)
      `, [
        p.participant_id,
        `Event "${updatedEvent.title}" details have been updated. Please review the updated schedule.`,
        eventId
      ]);
    }

    // Record in activity_history
    await client.query(`
      INSERT INTO activity_history (user_id, action_type, description, event_id)
      VALUES ($1, 'EVENT_EDIT', $2, $3);
    `, [req.user.id, `Edited event details for "${updatedEvent.title}"`, eventId]);

    await client.query('COMMIT');
    res.json({ event: updatedEvent });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
});

// POST /api/organizer/events/:id/cancel - Cancel Event Workflow
router.post('/events/:id/cancel', auth, requireOrganizer, async (req, res, next) => {
  const client = await pool.connect();
  try {
    const eventId = req.params.id;

    await client.query('BEGIN');
    const checkRes = await client.query(`
      SELECT e.*, e.event_date::text AS event_date_text, u.full_name AS organizer_name
      FROM events e
      JOIN users u ON u.id = e.organizer_id
      WHERE e.id = $1 AND e.organizer_id = $2
      FOR UPDATE OF e
    `, [eventId, req.user.id]);

    if (checkRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Event not found.' });
    }

    const currentEvent = checkRes.rows[0];
    if (currentEvent.status === 'ended' || currentEvent.status === 'cancelled') {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: `Event is already ${currentEvent.status}.` });
    }

    // Set event status to cancelled
    const cancellationResult = await client.query(`
      UPDATE events SET status = 'cancelled', updated_at = NOW() WHERE id = $1
      RETURNING updated_at AS cancelled_at
    `, [eventId]);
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

    // Notify all active participants
    const participants = await client.query(`
      SELECT id AS registration_id, participant_id
      FROM registrations
      WHERE event_id = $1 AND status = 'active'
      ORDER BY id
      FOR UPDATE
    `, [eventId]);

    for (const p of participants.rows) {
      await client.query(`
        INSERT INTO notifications (recipient_id, type, title, message, event_id, registration_id, created_at)
        SELECT $1, 'event_cancellation', 'Event Cancelled by Organizer', $2, $3, $4, $5
        WHERE NOT EXISTS (
          SELECT 1 FROM notifications
          WHERE recipient_id = $1 AND type = 'event_cancellation'
            AND event_id = $3 AND (registration_id = $4 OR registration_id IS NULL)
        )
      `, [
        p.participant_id,
        `The event '${currentEvent.title}' has been cancelled by the Organizer. Your registration is no longer active. Event date: ${currentEvent.event_date_text}. Organizer: ${currentEvent.organizer_name}. Cancelled: ${cancellationDateTime}.`,
        eventId,
        p.registration_id,
        cancelledAt
      ]);
    }

    // Record in activity_history
    await client.query(`
      INSERT INTO activity_history (user_id, action_type, description, event_id)
      VALUES ($1, 'EVENT_CANCEL', $2, $3);
    `, [req.user.id, `Cancelled event "${currentEvent.title}"`, eventId]);

    await client.query('COMMIT');
    res.json({ success: true, message: 'Event successfully cancelled.' });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
});

// GET /api/organizer/events/:id/participants - See Participants for This Event
router.get('/events/:id/participants', auth, requireOrganizer, async (req, res, next) => {
  try {
    const eventId = req.params.id;
    const { status, search, attendance } = req.query;

    const evCheck = await pool.query(
      'SELECT id, title, status FROM events WHERE id = $1 AND organizer_id = $2',
      [eventId, req.user.id]
    );
    if (evCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    let whereConditions = ['r.event_id = $1'];
    let params = [eventId];
    let paramIdx = 2;

    if (status) {
      whereConditions.push(`r.status = $${paramIdx++}`);
      params.push(status);
    }

    if (attendance) {
      whereConditions.push(`COALESCE(a.status, 'not_attended') = $${paramIdx++}`);
      params.push(attendance);
    }

    if (search) {
      whereConditions.push(`(r.snapshot_name ILIKE $${paramIdx} OR r.snapshot_email ILIKE $${paramIdx} OR r.snapshot_mobile ILIKE $${paramIdx})`);
      params.push(`%${search}%`);
      paramIdx++;
    }

    const participantsRes = await pool.query(`
      SELECT 
        r.id AS registration_id,
        r.participant_id,
        r.status AS registration_status,
        r.registered_at,
        r.cancelled_at,
        r.snapshot_name,
        r.snapshot_email,
        r.snapshot_mobile,
        COALESCE(a.status, 'not_attended') AS attendance_status,
        a.marked_at
      FROM registrations r
      LEFT JOIN attendance a ON a.registration_id = r.id
      WHERE ${whereConditions.join(' AND ')}
      ORDER BY r.registered_at ASC;
    `, params);

    // Summary counts based on total for this event
    // Requirement: A participant must be counted as Did Not Attend ONLY after the event has actually ended.
    // Before the event has ended, Did Not Attend = 0.
    const allSummaryRes = await pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE r.status = 'active') AS active_count,
        COUNT(*) FILTER (WHERE r.status = 'cancelled') AS cancelled_count,
        COUNT(*) FILTER (WHERE r.status = 'active' AND a.status = 'attended') AS attended_count,
        COUNT(*) FILTER (
          WHERE r.status = 'active' 
          AND (a.status IS NULL OR a.status != 'attended')
          AND (e.status = 'ended' OR (e.event_date < CURRENT_DATE) OR (e.event_date = CURRENT_DATE AND e.end_time < CURRENT_TIME))
        ) AS not_attended_count
      FROM registrations r
      JOIN events e ON r.event_id = e.id
      LEFT JOIN attendance a ON a.registration_id = r.id
      WHERE r.event_id = $1
      GROUP BY e.id;
    `, [eventId]);

    const summaryRow = allSummaryRes.rows[0] || {};

    res.json({
      event_title: evCheck.rows[0].title,
      event_status: evCheck.rows[0].status,
      summary: {
        total_registered: parseInt(summaryRow.active_count || 0),
        cancelled_count: parseInt(summaryRow.cancelled_count || 0),
        attended: parseInt(summaryRow.attended_count || 0),
        not_attended: parseInt(summaryRow.not_attended_count || 0)
      },
      participants: participantsRes.rows
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/organizer/events/:id/attendance - Attendance Tracking
router.post('/events/:id/attendance', auth, requireOrganizer, async (req, res, next) => {
  const client = await pool.connect();
  try {
    const eventId = req.params.id;
    const { registration_id, status } = req.body;

    if (!['attended', 'not_attended'].includes(status)) {
      return res.status(400).json({ error: 'Status must be attended or not_attended.' });
    }

    const regCheck = await client.query(`
      SELECT r.id, r.participant_id, e.organizer_id
      FROM registrations r
      JOIN events e ON r.event_id = e.id
      WHERE r.id = $1 AND e.id = $2 AND e.organizer_id = $3
    `, [registration_id, eventId, req.user.id]);

    if (regCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Registration record not found for this event.' });
    }

    const reg = regCheck.rows[0];

    await client.query('BEGIN');

    await client.query(`
      INSERT INTO attendance (registration_id, event_id, participant_id, status, marked_at)
      VALUES ($1, $2, $3, $4, NOW())
      ON CONFLICT (registration_id) DO UPDATE SET
        status = EXCLUDED.status,
        marked_at = NOW();
    `, [registration_id, eventId, reg.participant_id, status]);

    await client.query('COMMIT');
    res.json({ success: true, registration_id, status });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
});

// GET /api/organizer/history - Organizer History
router.get('/history', auth, requireOrganizer, async (req, res, next) => {
  try {
    const { event_title, date_from, date_to, event_type, location, venue, event_status } = req.query;
    const organizerId = req.user.id;

    let whereClauses = ['e.organizer_id = $1', "e.status IN ('ended','cancelled')"];
    let params = [organizerId];
    let paramIdx = 2;

    if (event_title) {
      whereClauses.push(`e.title ILIKE $${paramIdx++}`);
      params.push(`%${event_title}%`);
    }
    if (date_from) {
      whereClauses.push(`e.event_date >= $${paramIdx++}`);
      params.push(date_from);
    }
    if (date_to) {
      whereClauses.push(`e.event_date <= $${paramIdx++}`);
      params.push(date_to);
    }
    if (event_type) {
      whereClauses.push(`e.event_type ILIKE $${paramIdx++}`);
      params.push(`%${event_type}%`);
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
    if (event_status && ['ended', 'cancelled'].includes(event_status)) {
      whereClauses = whereClauses.filter(c => !c.includes("IN ('ended'"));
      whereClauses.push(`e.status = $${paramIdx++}`);
      params.push(event_status);
    }

    const result = await pool.query(`
      SELECT e.id, e.title, e.status, e.event_date, e.start_time, e.end_time, e.event_type,
             e.city, e.location, e.venue_name, e.capacity,
             e.active_registrations, e.currency, e.created_at
      FROM events e
      WHERE ${whereClauses.join(' AND ')}
      ORDER BY e.event_date DESC
    `, params);

    res.json({ events: result.rows });
  } catch (err) {
    next(err);
  }
});

// GET /api/organizer/activities - Paginated full recent activity records
router.get('/activities', auth, requireOrganizer, async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const requestedLimit = parseInt(req.query.limit, 10) || 5;
    const limit = Math.min(5, Math.max(1, requestedLimit));
    const offset = (page - 1) * limit;

    const countRes = await pool.query(
      'SELECT COUNT(*) FROM activity_history WHERE user_id = $1',
      [req.user.id]
    );
    const totalRecords = parseInt(countRes.rows[0].count || 0);
    const totalPages = Math.ceil(totalRecords / limit) || 1;

    const result = await pool.query(`
      SELECT id, action_type, description, event_id, created_at
      FROM activity_history
      WHERE user_id = $1
      ORDER BY created_at DESC
      LIMIT $2 OFFSET $3
    `, [req.user.id, limit, offset]);

    res.json({
      activities: result.rows,
      page,
      totalPages,
      totalRecords
    });
  } catch (err) {
    next(err);
  }
});

// Notifications endpoints
router.get('/notifications', auth, requireOrganizer, async (req, res, next) => {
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

router.patch('/notifications/:id/read', auth, requireOrganizer, async (req, res, next) => {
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

router.patch('/notifications/read-all', auth, requireOrganizer, async (req, res, next) => {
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
