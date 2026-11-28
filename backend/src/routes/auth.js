const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db/pool');
const { auth } = require('../middleware/auth');

const router = express.Router();

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const result = await pool.query(
      'SELECT id, email, password_hash, role, full_name, mobile_number, is_active FROM users WHERE email = $1',
      [email.toLowerCase().trim()]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = result.rows[0];
    if (!user.is_active) {
      return res.status(401).json({ error: 'Account is inactive' });
    }

    const isValid = await bcrypt.compare(password, user.password_hash);
    if (!isValid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = jwt.sign(
      { userId: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        full_name: user.full_name,
        mobile_number: user.mobile_number,
      }
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/register (Participant registration)
router.post('/register', async (req, res, next) => {
  try {
    const { email, password, full_name, mobile_number } = req.body;

    if (!email || !password || !full_name) {
      return res.status(400).json({ error: 'Email, password, and name are required' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email.toLowerCase().trim()]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const hash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO users (email, password_hash, role, full_name, mobile_number)
       VALUES ($1, $2, 'participant', $3, $4)
       RETURNING id, email, role, full_name, mobile_number`,
      [email.toLowerCase().trim(), hash, full_name.trim(), mobile_number?.trim() || null]
    );

    const newUser = result.rows[0];

    // Create default preferences
    await pool.query(
      'INSERT INTO user_preferences (user_id, theme) VALUES ($1, $2) ON CONFLICT (user_id) DO NOTHING',
      [newUser.id, 'light']
    );

    // Create subscription record (default: not subscribed)
    await pool.query(
      'INSERT INTO subscriptions (user_id, is_subscribed) VALUES ($1, false) ON CONFLICT (user_id) DO NOTHING',
      [newUser.id]
    );

    const token = jwt.sign(
      { userId: newUser.id, role: 'participant' },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    res.status(201).json({
      token,
      user: {
        id: newUser.id,
        email: newUser.email,
        role: newUser.role,
        full_name: newUser.full_name,
        mobile_number: newUser.mobile_number,
      }
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', auth, async (req, res) => {
  res.json({
    id: req.user.id,
    email: req.user.email,
    role: req.user.role,
    full_name: req.user.full_name,
    mobile_number: req.user.mobile_number,
  });
});

module.exports = router;
