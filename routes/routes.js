// routes/routes.js  (bus routes / schedules)
// GET    /api/routes          – all routes
// GET    /api/routes/:id      – single route
// POST   /api/routes          – create route (admin)
// PUT    /api/routes/:id      – update route (admin)
// DELETE /api/routes/:id      – delete route (admin)

const express = require('express');
const { body, validationResult } = require('express-validator');

const db   = require('../database/db');
const auth = require('../middleware/auth');

const router = express.Router();

function parseRoute(r) {
  if (!r) return null;
  return {
    ...r,
    stops:     JSON.parse(r.stops     || '[]'),
    dep_times: JSON.parse(r.dep_times || '[]'),
  };
}

// ── GET /api/routes ──────────────────────────────────────────
router.get('/', auth(), (req, res) => {
  const rows = db.prepare('SELECT * FROM routes ORDER BY id').all();
  res.json({ ok: true, data: rows.map(parseRoute) });
});

// ── GET /api/routes/:id ──────────────────────────────────────
router.get('/:id', auth(), (req, res) => {
  const row = db.prepare('SELECT * FROM routes WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ ok: false, message: 'Route not found.' });
  res.json({ ok: true, data: parseRoute(row) });
});

// ── POST /api/routes ─────────────────────────────────────────
router.post(
  '/',
  auth('admin'),
  [
    body('name').trim().notEmpty().withMessage('Route name required'),
    body('destination').trim().notEmpty().withMessage('Destination required'),
    body('stops').isArray({ min: 2 }).withMessage('At least 2 stops required'),
    body('depTimes').isArray({ min: 1 }).withMessage('At least 1 departure time required'),
    body('durationMin').isInt({ min: 1 }).withMessage('Duration in minutes required'),
  ],
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(422).json({ ok: false, errors: errors.array() });

    const { name, destination, stops, depTimes, durationMin } = req.body;

    const info = db.prepare(
      'INSERT INTO routes (name, destination, stops, dep_times, duration_min) VALUES (?, ?, ?, ?, ?)'
    ).run(name, destination, JSON.stringify(stops), JSON.stringify(depTimes), durationMin);

    const route = db.prepare('SELECT * FROM routes WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ ok: true, message: 'Route created.', data: parseRoute(route) });
  }
);

// ── PUT /api/routes/:id ──────────────────────────────────────
router.put('/:id', auth('admin'), (req, res) => {
  const row = db.prepare('SELECT * FROM routes WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ ok: false, message: 'Route not found.' });

  const { name, destination, stops, depTimes, durationMin } = req.body;

  db.prepare(`
    UPDATE routes SET
      name         = COALESCE(?, name),
      destination  = COALESCE(?, destination),
      stops        = COALESCE(?, stops),
      dep_times    = COALESCE(?, dep_times),
      duration_min = COALESCE(?, duration_min)
    WHERE id = ?
  `).run(name, destination, stops ? JSON.stringify(stops) : null, depTimes ? JSON.stringify(depTimes) : null, durationMin, req.params.id);

  const updated = db.prepare('SELECT * FROM routes WHERE id = ?').get(req.params.id);
  res.json({ ok: true, message: 'Route updated.', data: parseRoute(updated) });
});

// ── DELETE /api/routes/:id ───────────────────────────────────
router.delete('/:id', auth('admin'), (req, res) => {
  const row = db.prepare('SELECT * FROM routes WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ ok: false, message: 'Route not found.' });

  db.prepare('DELETE FROM routes WHERE id = ?').run(req.params.id);
  res.json({ ok: true, message: 'Route deleted.' });
});

module.exports = router;
