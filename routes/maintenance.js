// routes/maintenance.js
// GET    /api/maintenance          – all maintenance records (admin)
// GET    /api/maintenance/alerts   – unresolved alerts (admin)
// POST   /api/maintenance          – log a maintenance record (admin)
// PATCH  /api/maintenance/:id/resolve – mark as resolved (admin)
// DELETE /api/maintenance/:id      – delete record (admin)

const express = require('express');
const { body, validationResult } = require('express-validator');

const db   = require('../database/db');
const auth = require('../middleware/auth');

const router = express.Router();

// ── GET /api/maintenance ─────────────────────────────────────
router.get('/', auth('admin'), (req, res) => {
  const records = db.prepare(`
    SELECT m.*, b.route_name, b.destination
    FROM   maintenance m
    JOIN   buses b ON b.id = m.bus_id
    ORDER BY m.resolved ASC, m.service_date ASC
  `).all();
  res.json({ ok: true, data: records });
});

// ── GET /api/maintenance/alerts ──────────────────────────────
router.get('/alerts', auth(['admin', 'driver']), (req, res) => {
  const alerts = db.prepare(`
    SELECT m.*, b.route_name, b.destination
    FROM   maintenance m
    JOIN   buses b ON b.id = m.bus_id
    WHERE  m.resolved = 0
    ORDER BY m.severity DESC, m.service_date ASC
  `).all();
  res.json({ ok: true, data: alerts, count: alerts.length });
});

// ── POST /api/maintenance ────────────────────────────────────
router.post(
  '/',
  auth('admin'),
  [
    body('busId').notEmpty().withMessage('Bus ID required'),
    body('type').notEmpty().withMessage('Maintenance type required'),
    body('serviceDate').isDate().withMessage('Service date required (YYYY-MM-DD)'),
    body('severity').isIn(['low','medium','high']).withMessage('Severity must be low, medium, or high'),
  ],
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(422).json({ ok: false, errors: errors.array() });

    const { busId, type, description, mileageAt, serviceDate, severity } = req.body;

    const bus = db.prepare('SELECT id FROM buses WHERE id = ?').get(busId);
    if (!bus) return res.status(404).json({ ok: false, message: 'Bus not found.' });

    // Flag the bus as maintenance
    db.prepare("UPDATE buses SET status = 'maintenance', updated_at = datetime('now') WHERE id = ?").run(busId);

    const info = db.prepare(
      'INSERT INTO maintenance (bus_id, type, description, mileage_at, service_date, severity) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(busId, type, description || null, mileageAt || null, serviceDate, severity);
    
    const record = db.prepare('SELECT * FROM maintenance WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ ok: true, message: 'Maintenance logged. Bus flagged.', data: record });
  }
);

// ── PATCH /api/maintenance/:id/resolve ──────────────────────
router.patch('/:id/resolve', auth('admin'), (req, res) => {
  const record = db.prepare('SELECT * FROM maintenance WHERE id = ?').get(req.params.id);
  if (!record) return res.status(404).json({ ok: false, message: 'Record not found.' });

  db.prepare("UPDATE maintenance SET resolved = 1 WHERE id = ?").run(req.params.id);

  // Check if all maintenance alerts for that bus are resolved – if so, set bus back to active
  const pending = db.prepare('SELECT COUNT(*) AS cnt FROM maintenance WHERE bus_id = ? AND resolved = 0').get(record.bus_id);
  if (pending.cnt === 0) {
    db.prepare("UPDATE buses SET status = 'active', updated_at = datetime('now') WHERE id = ?").run(record.bus_id);
  }

  res.json({ ok: true, message: 'Maintenance resolved.' });
});

// ── DELETE /api/maintenance/:id ──────────────────────────────
router.delete('/:id', auth('admin'), (req, res) => {
  const record = db.prepare('SELECT * FROM maintenance WHERE id = ?').get(req.params.id);
  if (!record) return res.status(404).json({ ok: false, message: 'Record not found.' });

  db.prepare('DELETE FROM maintenance WHERE id = ?').run(req.params.id);
  res.json({ ok: true, message: 'Record deleted.' });
});

module.exports = router;
