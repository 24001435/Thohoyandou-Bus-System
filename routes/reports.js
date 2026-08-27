// routes/reports.js
// GET /api/reports/fleet        – fleet summary
// GET /api/reports/drivers      – driver summary
// GET /api/reports/tickets      – booking / revenue summary
// GET /api/reports/maintenance  – maintenance summary
// GET /api/reports/troubles     – trouble incidents summary

const express = require('express');
const db   = require('../database/db');
const auth = require('../middleware/auth');

const router = express.Router();

// ── GET /api/reports/fleet ───────────────────────────────────
router.get('/fleet', auth('admin'), (req, res) => {
  const total       = db.prepare("SELECT COUNT(*) AS n FROM buses").get().n;
  const active      = db.prepare("SELECT COUNT(*) AS n FROM buses WHERE status = 'active'").get().n;
  const onRoute     = db.prepare("SELECT COUNT(*) AS n FROM buses WHERE status = 'on-route'").get().n;
  const maintenance = db.prepare("SELECT COUNT(*) AS n FROM buses WHERE status = 'maintenance'").get().n;
  const inactive    = db.prepare("SELECT COUNT(*) AS n FROM buses WHERE status = 'inactive'").get().n;
  const avgMileage  = db.prepare("SELECT AVG(mileage) AS avg FROM buses").get().avg;

  res.json({
    ok: true,
    data: {
      total, active, onRoute, maintenance, inactive,
      averageMileage: Math.round(avgMileage || 0),
    },
  });
});

// ── GET /api/reports/drivers ─────────────────────────────────
router.get('/drivers', auth('admin'), (req, res) => {
  const total     = db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'driver'").get().n;
  const assigned  = db.prepare("SELECT COUNT(*) AS n FROM driver_profiles WHERE bus_id IS NOT NULL").get().n;
  const drivers   = db.prepare(`
    SELECT u.first_name||' '||u.last_name AS name, dp.shift, dp.license_no,
           b.route_name, b.destination, b.status AS bus_status
    FROM   users u
    LEFT JOIN driver_profiles dp ON dp.user_id = u.id
    LEFT JOIN buses b ON b.id = dp.bus_id
    WHERE  u.role = 'driver'
  `).all();

  res.json({ ok: true, data: { total, assigned, unassigned: total - assigned, drivers } });
});

// ── GET /api/reports/tickets ─────────────────────────────────
router.get('/tickets', auth('admin'), (req, res) => {
  const total     = db.prepare("SELECT COUNT(*) AS n FROM tickets").get().n;
  const confirmed = db.prepare("SELECT COUNT(*) AS n FROM tickets WHERE status = 'confirmed'").get().n;
  const cancelled = db.prepare("SELECT COUNT(*) AS n FROM tickets WHERE status = 'cancelled'").get().n;
  const seats     = db.prepare("SELECT SUM(seats) AS s FROM tickets WHERE status != 'cancelled'").get().s || 0;

  const byRoute   = db.prepare(`
    SELECT r.name AS route, r.destination, COUNT(t.id) AS bookings, SUM(t.seats) AS seats_sold
    FROM   tickets t
    JOIN   routes r ON r.id = t.route_id
    WHERE  t.status != 'cancelled'
    GROUP BY r.id
    ORDER BY bookings DESC
  `).all();

  res.json({ ok: true, data: { total, confirmed, cancelled, totalSeatsSold: seats, byRoute } });
});

// ── GET /api/reports/maintenance ─────────────────────────────
router.get('/maintenance', auth('admin'), (req, res) => {
  const total    = db.prepare("SELECT COUNT(*) AS n FROM maintenance").get().n;
  const pending  = db.prepare("SELECT COUNT(*) AS n FROM maintenance WHERE resolved = 0").get().n;
  const resolved = db.prepare("SELECT COUNT(*) AS n FROM maintenance WHERE resolved = 1").get().n;
  const high     = db.prepare("SELECT COUNT(*) AS n FROM maintenance WHERE severity = 'high' AND resolved = 0").get().n;
  const records  = db.prepare(`
    SELECT m.*, b.route_name
    FROM   maintenance m JOIN buses b ON b.id = m.bus_id
    ORDER  BY m.resolved, m.service_date
  `).all();

  res.json({ ok: true, data: { total, pending, resolved, highSeverityPending: high, records } });
});

// ── GET /api/reports/troubles ─────────────────────────────────
router.get('/troubles', auth('admin'), (req, res) => {
  const total    = db.prepare("SELECT COUNT(*) AS n FROM trouble_alerts").get().n;
  const open     = db.prepare("SELECT COUNT(*) AS n FROM trouble_alerts WHERE resolved = 0").get().n;
  const resolved = db.prepare("SELECT COUNT(*) AS n FROM trouble_alerts WHERE resolved = 1").get().n;
  const byType   = db.prepare(`
    SELECT type, COUNT(*) AS count FROM trouble_alerts GROUP BY type ORDER BY count DESC
  `).all();

  res.json({ ok: true, data: { total, open, resolved, byType } });
});

module.exports = router;
