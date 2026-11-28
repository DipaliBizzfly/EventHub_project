const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../db/pool');
const { auth } = require('../middleware/auth');

const router = express.Router();

// GET /api/users/profile
router.get('/profile', auth, async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.email, u.full_name, u.mobile_number, u.role, u.created_at,
              up.theme
       FROM users u
       LEFT JOIN user_preferences up ON up.user_id = u.id
       WHERE u.id = $1`,
      [req.user.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'User not found' });
    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/users/profile
router.patch('/profile', auth, async (req, res, next) => {
  try {
    const { full_name, mobile_number } = req.body;
    if (!full_name || !full_name.trim()) {
      return res.status(400).json({ error: 'Name is required' });
    }

    const result = await pool.query(
      `UPDATE users SET full_name = $1, mobile_number = $2
       WHERE id = $3
       RETURNING id, email, full_name, mobile_number, role`,
      [full_name.trim(), mobile_number?.trim() || null, req.user.id]
    );

    res.json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

// GET /api/users/preferences
router.get('/preferences', auth, async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT theme FROM user_preferences WHERE user_id = $1',
      [req.user.id]
    );
    res.json(result.rows[0] || { theme: 'light' });
  } catch (err) {
    next(err);
  }
});

// PUT /api/users/preferences
router.put('/preferences', auth, async (req, res, next) => {
  try {
    const { theme } = req.body;
    if (!['light', 'dark', 'system'].includes(theme)) {
      return res.status(400).json({ error: 'Invalid theme value' });
    }

    await pool.query(
      `INSERT INTO user_preferences (user_id, theme) VALUES ($1, $2)
       ON CONFLICT (user_id) DO UPDATE SET theme = EXCLUDED.theme`,
      [req.user.id, theme]
    );

    res.json({ theme });
  } catch (err) {
    next(err);
  }
});

// PUT /api/users/update-password
router.put('/update-password', auth, async (req, res, next) => {
  try {
    const { current_password, new_password, confirm_new_password } = req.body;

    if (!current_password || !new_password || !confirm_new_password) {
      return res.status(400).json({ error: 'All three password fields are mandatory.' });
    }

    if (new_password !== confirm_new_password) {
      return res.status(400).json({ error: 'Confirm New Password must match New Password.' });
    }

    if (new_password.length < 6) {
      return res.status(400).json({ error: 'New Password must be at least 6 characters long.' });
    }

    if (current_password === new_password) {
      return res.status(400).json({ error: 'New Password cannot be the same as your Current Password.' });
    }

    // Retrieve user's current password hash
    const userRes = await pool.query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
    if (userRes.rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const isMatch = await bcrypt.compare(current_password, userRes.rows[0].password_hash);
    if (!isMatch) {
      return res.status(400).json({ error: 'Your current password is incorrect. Please try again.' });
    }

    const newHash = await bcrypt.hash(new_password, 10);
    await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, req.user.id]);

    // Create security notification
    try {
      await pool.query(
        `INSERT INTO notifications (recipient_id, type, title, message)
         VALUES ($1, 'system', 'Password Updated Successfully', 'Your account password was recently changed. If you did not make this change, please contact support immediately.')`,
        [req.user.id]
      );
    } catch (_) {}

    res.json({ success: true, message: 'Your password has been updated successfully.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
