const jwt = require('jsonwebtoken');
const pool = require('../db/pool');

const auth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const result = await pool.query(
      'SELECT id, email, role, full_name, mobile_number, is_active FROM users WHERE id = $1',
      [decoded.userId]
    );
    if (result.rows.length === 0 || !result.rows[0].is_active) {
      return res.status(401).json({ error: 'Invalid or inactive account' });
    }
    req.user = result.rows[0];
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};

const requireOrganizer = (req, res, next) => {
  if (req.user.role !== 'organizer') {
    return res.status(403).json({ error: 'Access denied: Organizer only' });
  }
  next();
};

const requireParticipant = (req, res, next) => {
  if (req.user.role !== 'participant') {
    return res.status(403).json({ error: 'Access denied: Participant only' });
  }
  next();
};

const requireReceptionist = (req, res, next) => {
  if (req.user.role !== 'receptionist') {
    return res.status(403).json({ error: 'Access denied: Receptionist only' });
  }
  next();
};

module.exports = { auth, requireOrganizer, requireParticipant, requireReceptionist };
