// routes/auth.js
// POST /api/auth/register  – create a new user (admin | driver | passenger)
// POST /api/auth/login     – authenticate and return a JWT

const express = require('express');
const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');

const db     = require('../database/db');
const router = express.Router();

// ── Helpers ──────────────────────────────────────────────────
function signToken(user) {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not defined in your environment variables (.env file).');
  }

  return jwt.sign(
    {
      id:        user.id,
      email:     user.email,
      role:      user.role,
      firstName: user.first_name,
      lastName:  user.last_name,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
  );
}

function safeUser(user) {
  // Never send the password hash back to the client
  const { password, ...safe } = user;
  return safe;
}

// ── POST /api/auth/register ──────────────────────────────────
router.post(
  '/register',
  [
    body('firstName').trim().notEmpty().withMessage('First name is required'),
    body('lastName').trim().notEmpty().withMessage('Last name is required'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('phone').matches(/^\d{10}$/).withMessage('Phone number must be exactly 10 digits without spaces or country codes'),
    body('role')
      .isIn(['admin', 'driver', 'passenger'])
      .withMessage('Role must be admin, driver, or passenger'),
  ],
  (req, res) => {
    // Validate
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(422).json({ ok: false, errors: errors.array() });
    }

    const { firstName, lastName, email, password, phone = '', role } = req.body;

    // Check for existing email
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      return res.status(409).json({ ok: false, message: 'This email is already registered.' });
    }

    // Hash password
    const hash = bcrypt.hashSync(password, 10);

    // Insert user
    const info = db.prepare(
      'INSERT INTO users (first_name, last_name, email, phone, password, role) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(firstName, lastName, email, phone, hash, role);

    // If driver, create an empty driver profile row (details filled from dashboard)
    if (role === 'driver') {
      db.prepare(`
        INSERT OR IGNORE INTO driver_profiles (user_id) VALUES (?)
      `).run(info.lastInsertRowid);
    }

    // Return the new user + token so they can go straight to their dashboard
    const newUser = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
    const token   = signToken(newUser);

    return res.status(201).json({
      ok:    true,
      message: 'Account created successfully.',
      token,
      user:  safeUser(newUser),
    });
  }
);

// ── POST /api/auth/login ─────────────────────────────────────
router.post(
  '/login',
  [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
    body('role').isIn(['admin', 'driver', 'passenger']).withMessage('Invalid role'),
  ],
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(422).json({ ok: false, errors: errors.array() });
    }

    const { email, password, role } = req.body;

    const user = db.prepare('SELECT * FROM users WHERE email = ? AND role = ?').get(email, role);

    if (!user || !bcrypt.compareSync(password, user.password)) {
      return res.status(401).json({
        ok:      false,
        message: 'Invalid email, password, or role. Please try again.',
      });
    }

    const token = signToken(user);

    return res.json({
      ok:    true,
      message: 'Login successful.',
      token,
      user:  safeUser(user),
    });
  }
);

module.exports = router;
