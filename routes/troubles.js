// routes/troubles.js
// GET    /api/troubles         – all trouble alerts
// POST   /api/troubles         – report trouble (admin / driver)
// PATCH  /api/troubles/:id/resolve – resolve alert (admin)

const express = require('express');
const { body, validationResult } = require('express-validator');

const db   = require('../database/db');
const auth = require('../middleware/auth');

const router = express.Router();

// ── GET /api/troubles ────────────────────────────────────────
router.get('/', auth(), (req, res) => {
  const alerts = db.prepare(`
    SELECT t.*, b.route_name, b.destination,
           u.first_name || ' ' || u.last_name AS reported_by_name
    FROM   trouble_alerts t
    JOIN   buses b  ON b.id = t.bus_id
    LEFT JOIN users u ON u.id = t.reported_by
    ORDER BY t.resolved ASC, t.created_at DESC
  `).all();
  res.json({ ok: true, data: alerts });
});

// ── POST /api/troubles ───────────────────────────────────────
router.post(
  '/',
  auth(['admin', 'driver']),
  [
    body('busId').notEmpty().withMessage('Bus ID required'),
    body('type').isIn(['Delayed','Breakdown','Congestion','Other']).withMessage('Invalid type'),
    body('message').trim().notEmpty().withMessage('Message is required'),
  ],
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(422).json({ ok: false, errors: errors.array() });

    const { busId, type, message, location } = req.body;

    const bus = db.prepare('SELECT id FROM buses WHERE id = ?').get(busId);
    if (!bus) return res.status(404).json({ ok: false, message: 'Bus not found.' });

    // Update bus status based on trouble type
    if (type === 'Breakdown') {
      db.prepare("UPDATE buses SET status = 'inactive', updated_at = datetime('now') WHERE id = ?").run(busId);
    } else if (type === 'Delayed' || type === 'Congestion') {
      db.prepare("UPDATE buses SET status = 'on-route', updated_at = datetime('now') WHERE id = ?").run(busId);
    }

   const info = db.prepare(
      'INSERT INTO trouble_alerts (bus_id, type, message, location, reported_by) VALUES (?, ?, ?, ?, ?)'
    ).run(busId, type, message, location || null, req.user.id);
    
    const alert = db.prepare('SELECT * FROM trouble_alerts WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ ok: true, message: 'Trouble alert submitted.', data: alert });
  }
);

// ── PATCH /api/troubles/:id/resolve ─────────────────────────
router.patch('/:id/resolve', auth('admin'), (req, res) => {
  const alert = db.prepare('SELECT * FROM trouble_alerts WHERE id = ?').get(req.params.id);
  if (!alert) return res.status(404).json({ ok: false, message: 'Alert not found.' });

  db.prepare("UPDATE trouble_alerts SET resolved = 1, resolved_at = datetime('now') WHERE id = ?")
    .run(req.params.id);

  // Set bus back to active if no other unresolved troubles
  const stillPending = db.prepare(
    'SELECT COUNT(*) AS cnt FROM trouble_alerts WHERE bus_id = ? AND resolved = 0'
  ).get(alert.bus_id);

  if (stillPending.cnt === 0) {
    db.prepare("UPDATE buses SET status = 'active', updated_at = datetime('now') WHERE id = ?").run(alert.bus_id);
  }

  res.json({ ok: true, message: 'Alert resolved.' });
});

module.exports = router;
