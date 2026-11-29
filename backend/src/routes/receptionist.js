const express = require('express');
const pool = require('../db/pool');
const { auth, requireReceptionist } = require('../middleware/auth');

const router = express.Router();

// Receptionists can view event information, but cannot create or manage events.
router.get('/events', auth, requireReceptionist, async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT id, title, description, event_type, event_date::text AS event_date, start_time, end_time,
             registration_deadline, venue_name, city, location, full_address,
             capacity, active_registrations, status
      FROM events
      ORDER BY event_date ASC, start_time ASC
    `);
    res.json({ events: result.rows });
  } catch (err) {
    next(err);
  }
});

router.get('/events/:id', auth, requireReceptionist, async (req, res, next) => {
  try {
    const result = await pool.query(`
      SELECT id, title, description, event_type, event_date::text AS event_date, start_time, end_time,
             registration_deadline, venue_name, city, location, full_address,
             capacity, active_registrations, status
      FROM events
      WHERE id = $1
    `, [req.params.id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found.' });
    }
    res.json({ event: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
