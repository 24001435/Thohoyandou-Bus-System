// routes/drivers.js
// GET    /api/drivers              – all drivers (admin)
// GET    /api/drivers/:id          – single driver profile
// GET    /api/drivers/:id/profile  – driver's extended profile
// PUT    /api/drivers/:id/profile  – driver updates their own profile (shift, license, etc.)
// DELETE /api/drivers/:id          – admin removes a driver

const express = require('express');
const db   = require('../database/db');
const auth = require('../middleware/auth');

const router = express.Router();

function buildDriverResponse(user, profile) {
  return {
    id:         user.id,
    firstName:  user.first_name,
    lastName:   user.last_name,
    fullName:   `${user.first_name} ${user.last_name}`,
    email:      user.email,
    phone:      user.phone,
    role:       user.role,
    createdAt:  user.created_at,
    profile: profile ? {
      licenseNo:   profile.license_no,
      shift:       profile.shift,
      experience:  profile.experience,
      busId:       profile.bus_id,
    } : null,
  };
}

// ── GET /api/drivers ─────────────────────────────────────────
router.get('/', auth('admin'), (req, res) => {
  const drivers = db.prepare(`
    SELECT u.*, dp.license_no, dp.shift, dp.experience, dp.bus_id,
           b.route_name, b.destination
    FROM   users u
    LEFT JOIN driver_profiles dp ON dp.user_id = u.id
    LEFT JOIN buses b ON b.id = dp.bus_id
    WHERE  u.role = 'driver'
    ORDER BY u.last_name
  `).all();

  res.json({ ok: true, data: drivers.map(d => buildDriverResponse(d, d)) });
});

// ── GET /api/drivers/:id ─────────────────────────────────────
router.get('/:id', auth(['admin', 'driver']), (req, res) => {
  // Drivers can only see their own profile
  if (req.user.role === 'driver' && req.user.id != req.params.id) {
    return res.status(403).json({ ok: false, message: 'Access denied.' });
  }

  const user = db.prepare("SELECT * FROM users WHERE id = ? AND role = 'driver'").get(req.params.id);
  if (!user) return res.status(404).json({ ok: false, message: 'Driver not found.' });

  const profile = db.prepare('SELECT * FROM driver_profiles WHERE user_id = ?').get(req.params.id);
  res.json({ ok: true, data: buildDriverResponse(user, profile) });
});

// ── PUT /api/drivers/:id/profile ─────────────────────────────
// Driver fills in their profile details from the dashboard (after signing up)
router.put('/:id/profile', auth(['admin', 'driver']), (req, res) => {
  // Drivers can only update their own profile
  if (req.user.role === 'driver' && req.user.id != req.params.id) {
    return res.status(403).json({ ok: false, message: 'Access denied.' });
  }

  const user = db.prepare("SELECT id FROM users WHERE id = ? AND role = 'driver'").get(req.params.id);
  if (!user) return res.status(404).json({ ok: false, message: 'Driver not found.' });

  const { licenseNo, shift, experience } = req.body;

  // Insert driver profile
 db.prepare(`
    INSERT INTO driver_profiles (user_id, license_no, shift, experience, updated_at)
    VALUES (?, ?, ?, ?, datetime('now'))
    ON CONFLICT(user_id) DO UPDATE SET
      license_no = COALESCE(?, license_no),
      shift      = COALESCE(?, shift),
      experience = COALESCE(?, experience),
      updated_at = datetime('now')
  `).run(req.params.id, licenseNo, shift, experience, licenseNo, shift, experience);

  const profile = db.prepare('SELECT * FROM driver_profiles WHERE user_id = ?').get(req.params.id);
  res.json({ ok: true, message: 'Profile updated.', data: profile });
});

// ── DELETE /api/drivers/:id ──────────────────────────────────
router.delete('/:id', auth('admin'), (req, res) => {
  const user = db.prepare("SELECT id FROM users WHERE id = ? AND role = 'driver'").get(req.params.id);
  if (!user) return res.status(404).json({ ok: false, message: 'Driver not found.' });

  db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  res.json({ ok: true, message: 'Driver removed.' });
});

module.exports = router;
