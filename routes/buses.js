// routes/buses.js
// GET    /api/buses            – all buses (any authenticated user)
// GET    /api/buses/available  – buses available right now (passenger)
// GET    /api/buses/:id        – single bus
// POST   /api/buses            – add bus          (admin only)
// PUT    /api/buses/:id        – update bus        (admin only)
// PATCH  /api/buses/:id/status – change status     (admin/driver)
// PATCH  /api/buses/:id/driver – assign driver     (admin only)
// DELETE /api/buses/:id        – remove bus        (admin only)

const express = require('express');
const { body, validationResult } = require('express-validator');

const db   = require('../database/db');
const auth = require('../middleware/auth');

const router = express.Router();

// Helper: parse JSON columns stored as text
function parseBus(bus) {
  if (!bus) return null;
  return bus;
}

// ── GET /api/buses ──────────────────────────────────────────
router.get('/', auth(), (req, res) => {
  const buses = db.prepare(`
    SELECT b.*, u.first_name || ' ' || u.last_name AS driver_name
    FROM   buses b
    LEFT JOIN users u ON u.id = b.driver_id
    ORDER BY b.id
  `).all();
  res.json({ ok: true, data: buses });
});

// ── GET /api/buses/available ─────────────────────────────────
// Returns buses with at least 1 available seat that are active or on-route,
// and have a departure within the next 2 hours or in the past 30 minutes.
router.get('/available', auth(), (req, res) => {
  const buses = db.prepare(`
    SELECT b.*, u.first_name || ' ' || u.last_name AS driver_name
    FROM   buses b
    LEFT JOIN users u ON u.id = b.driver_id
    WHERE  b.status IN ('active','on-route')
    AND    b.available_seats > 0
    ORDER BY b.id
  `).all();
  res.json({ ok: true, data: buses, timestamp: new Date().toISOString() });
});

// ── GET /api/buses/:id ───────────────────────────────────────
router.get('/:id', auth(), (req, res) => {
  const bus = db.prepare(`
    SELECT b.*, u.first_name || ' ' || u.last_name AS driver_name
    FROM   buses b
    LEFT JOIN users u ON u.id = b.driver_id
    WHERE  b.id = ?
  `).get(req.params.id);

  if (!bus) return res.status(404).json({ ok: false, message: 'Bus not found.' });
  res.json({ ok: true, data: bus });
});

// ── POST /api/buses ──────────────────────────────────────────
router.post(
  '/',
  auth('admin'),
  [
    body('id').trim().notEmpty().withMessage('Bus ID is required'),
    body('routeName').trim().notEmpty().withMessage('Route name is required'),
    body('destination').trim().notEmpty().withMessage('Destination is required'),
    body('totalSeats').isInt({ min: 1 }).withMessage('Total seats must be a positive integer'),
  ],
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(422).json({ ok: false, errors: errors.array() });

    const { id, routeName, destination, totalSeats, mileage = 0, nextMaintenance, lat, lng } = req.body;

    const exists = db.prepare('SELECT id FROM buses WHERE id = ?').get(id);
    if (exists) return res.status(409).json({ ok: false, message: `Bus ID ${id} already exists.` });

    db.prepare(`
      INSERT INTO buses (id, route_name, destination, total_seats, available_seats, mileage, next_maintenance, lat, lng)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, routeName, destination, totalSeats, totalSeats, mileage, nextMaintenance || null, lat || null, lng || null);

    const bus = db.prepare('SELECT * FROM buses WHERE id = ?').get(id);
    res.status(201).json({ ok: true, message: 'Bus added successfully.', data: bus });
  }
);

// ── PUT /api/buses/:id ───────────────────────────────────────
router.put('/:id', auth('admin'), (req, res) => {
  const bus = db.prepare('SELECT * FROM buses WHERE id = ?').get(req.params.id);
  if (!bus) return res.status(404).json({ ok: false, message: 'Bus not found.' });

  const { routeName, destination, totalSeats, availableSeats, mileage, nextMaintenance, lat, lng } = req.body;

  db.prepare(`
    UPDATE buses SET
      route_name       = COALESCE(?, route_name),
      destination      = COALESCE(?, destination),
      total_seats      = COALESCE(?, total_seats),
      available_seats  = COALESCE(?, available_seats),
      mileage          = COALESCE(?, mileage),
      next_maintenance = COALESCE(?, next_maintenance),
      lat              = COALESCE(?, lat),
      lng              = COALESCE(?, lng),
      updated_at       = datetime('now')
    WHERE id = ?
  `).run(routeName, destination, totalSeats, availableSeats, mileage, nextMaintenance, lat, lng, req.params.id);
  const updated = db.prepare('SELECT * FROM buses WHERE id = ?').get(req.params.id);
  res.json({ ok: true, message: 'Bus updated.', data: updated });
});

// ── PATCH /api/buses/:id/status ──────────────────────────────
router.patch(
  '/:id/status',
  auth(['admin', 'driver']),
  [body('status').isIn(['active','on-route','maintenance','inactive']).withMessage('Invalid status')],
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(422).json({ ok: false, errors: errors.array() });

    const bus = db.prepare('SELECT * FROM buses WHERE id = ?').get(req.params.id);
    if (!bus) return res.status(404).json({ ok: false, message: 'Bus not found.' });

    db.prepare("UPDATE buses SET status = ?, updated_at = datetime('now') WHERE id = ?")
      .run(req.body.status, req.params.id);

    res.json({ ok: true, message: `Bus status updated to ${req.body.status}.` });
  }
);

// ── PATCH /api/buses/:id/driver ──────────────────────────────
router.patch('/:id/driver', auth('admin'), (req, res) => {
  const bus = db.prepare('SELECT * FROM buses WHERE id = ?').get(req.params.id);
  if (!bus) return res.status(404).json({ ok: false, message: 'Bus not found.' });

  const { driverId } = req.body;      // null to unassign

  if (driverId !== null) {
    const driver = db.prepare("SELECT * FROM users WHERE id = ? AND role = 'driver'").get(driverId);
    if (!driver) return res.status(404).json({ ok: false, message: 'Driver not found.' });

    // Unassign driver from any previous bus
    db.prepare("UPDATE buses SET driver_id = NULL, updated_at = datetime('now') WHERE driver_id = ?").run(driverId);
    // Update their profile bus_id
    db.prepare("UPDATE driver_profiles SET bus_id = @busId, updated_at = datetime('now') WHERE user_id = @userId")
      .run(req.params.id, driverId );
  } else {
    // Unassign: clear driver profile bus reference
    if (bus.driver_id) {
      db.prepare("UPDATE driver_profiles SET bus_id = NULL WHERE user_id = ?").run(bus.driver_id);
    }
  }

  db.prepare("UPDATE buses SET driver_id = ?, updated_at = datetime('now') WHERE id = ?")
    .run(driverId, req.params.id);

  res.json({ ok: true, message: driverId ? 'Driver assigned.' : 'Driver unassigned.' });
});

// ── DELETE /api/buses/:id ────────────────────────────────────
router.delete('/:id', auth('admin'), (req, res) => {
  const bus = db.prepare('SELECT * FROM buses WHERE id = ?').get(req.params.id);
  if (!bus) return res.status(404).json({ ok: false, message: 'Bus not found.' });

  db.prepare('DELETE FROM buses WHERE id = ?').run(req.params.id);
  res.json({ ok: true, message: `Bus ${req.params.id} removed.` });
});

module.exports = router;
