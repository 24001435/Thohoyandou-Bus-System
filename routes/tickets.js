// routes/tickets.js
// GET    /api/tickets           – passenger's own tickets (or all tickets for admin)
// POST   /api/tickets           – book a ticket (passenger)
// PATCH  /api/tickets/:id/cancel – cancel a ticket (passenger / admin)

const express = require('express');
const { body, validationResult } = require('express-validator');

const db   = require('../database/db');
const auth = require('../middleware/auth');

const router = express.Router();

function genRef() {
  return 'TBS-' + Math.random().toString(36).slice(2, 8).toUpperCase();
}

// ── GET /api/tickets ─────────────────────────────────────────
router.get('/', auth(), (req, res) => {
  const isAdmin = req.user.role === 'admin';

  const query = isAdmin
    ? `SELECT t.*, u.first_name||' '||u.last_name AS passenger_name, r.name AS route_name, r.destination
       FROM tickets t
       JOIN users u   ON u.id = t.user_id
       JOIN routes r  ON r.id = t.route_id
       ORDER BY t.created_at DESC`
    : `SELECT t.*, r.name AS route_name, r.destination, r.stops, r.dep_times
       FROM tickets t
       JOIN routes r ON r.id = t.route_id
       WHERE t.user_id = ?
       ORDER BY t.created_at DESC`;

  const tickets = isAdmin
    ? db.prepare(query).all()
    : db.prepare(query).all(req.user.id);

  res.json({ ok: true, data: tickets });
});

// ── POST /api/tickets ────────────────────────────────────────
router.post(
  '/',
  auth('passenger'),
  [
    body('busId').notEmpty().withMessage('Bus ID required'),
    body('routeId').isInt().withMessage('Route ID required'),
    body('depDate').isDate().withMessage('Departure date required (YYYY-MM-DD)'),
    body('depTime').notEmpty().withMessage('Departure time required'),
    body('seats').isInt({ min: 1, max: 10 }).withMessage('Seats must be between 1 and 10'),
  ],
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(422).json({ ok: false, errors: errors.array() });

    const { busId, routeId, depDate, depTime, seats } = req.body;

    // Check bus exists and is available
    const bus = db.prepare("SELECT * FROM buses WHERE id = ? AND status IN ('active','on-route')").get(busId);
    if (!bus) return res.status(400).json({ ok: false, message: 'Bus is not available for booking.' });

    if (bus.available_seats < seats) {
      return res.status(400).json({ ok: false, message: `Only ${bus.available_seats} seat(s) available.` });
    }

    const route = db.prepare('SELECT * FROM routes WHERE id = ?').get(routeId);
    if (!route) return res.status(404).json({ ok: false, message: 'Route not found.' });

    // Create ticket + decrement seats in a transaction
    const createTicket = db.transaction(() => {
      let ref = genRef();
      // Make ref unique
      while (db.prepare('SELECT id FROM tickets WHERE ref = ?').get(ref)) ref = genRef();

      const info = db.prepare(
        'INSERT INTO tickets (ref, user_id, bus_id, route_id, dep_date, dep_time, seats) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(ref, req.user.id, busId, routeId, depDate, depTime, seats);
      
      db.prepare("UPDATE buses SET available_seats = available_seats - ?, updated_at = datetime('now') WHERE id = ?")
        .run(seats, busId);

      return db.prepare('SELECT * FROM tickets WHERE id = ?').get(info.lastInsertRowid);
    });

    const ticket = createTicket();
    res.status(201).json({ ok: true, message: 'Booking confirmed!', data: ticket });
  }
);

// ── PATCH /api/tickets/:id/cancel ───────────────────────────
router.patch('/:id/cancel', auth(['passenger', 'admin']), (req, res) => {
  const ticket = db.prepare('SELECT * FROM tickets WHERE id = ?').get(req.params.id);
  if (!ticket) return res.status(404).json({ ok: false, message: 'Ticket not found.' });

  // Passengers can only cancel their own tickets
  if (req.user.role === 'passenger' && ticket.user_id !== req.user.id) {
    return res.status(403).json({ ok: false, message: 'Access denied.' });
  }
  if (ticket.status === 'cancelled') {
    return res.status(400).json({ ok: false, message: 'Ticket already cancelled.' });
  }

  const cancel = db.transaction(() => {
    db.prepare("UPDATE tickets SET status = 'cancelled' WHERE id = ?").run(ticket.id);
    // Return seats to bus
    db.prepare("UPDATE buses SET available_seats = available_seats + ?, updated_at = datetime('now') WHERE id = ?")
      .run(ticket.seats, ticket.bus_id);
  });

  cancel();
  res.json({ ok: true, message: 'Ticket cancelled and seats released.' });
});

module.exports = router;
