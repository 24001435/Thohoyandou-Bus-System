// server.js  –  Thohoyandou Bus System API + Frontend
// Start dev:  npm run dev
// Start prod: npm start
// Access:     http://localhost:3000

require('dotenv').config();

const express      = require('express');
const cors         = require('cors');
const morgan       = require('morgan');
const path         = require('path');
const errorHandler = require('./middleware/errorHandler');

// Import route modules
const authRoutes        = require('./routes/auth');
const busesRoutes       = require('./routes/buses');
const routesRoutes      = require('./routes/routes');
const driversRoutes     = require('./routes/drivers');
const ticketsRoutes     = require('./routes/tickets');
const maintenanceRoutes = require('./routes/maintenance');
const troublesRoutes    = require('./routes/troubles');
const reportsRoutes     = require('./routes/reports');

const app  = express();
const PORT = process.env.PORT || 3000;

// ── MIDDLEWARE ────────────────────────────────────────────────
app.use(cors({
  origin:      process.env.FRONTEND_ORIGIN || '*',
  credentials: true,
}));

app.use(express.json());
app.use(morgan('dev'));

// ── SERVE FRONTEND (static files from /public) ────────────────
app.use(express.static(path.join(__dirname, 'public')));

// ── API ROUTES ───────────────────────────────────────────────
app.use('/api/auth',        authRoutes);
app.use('/api/buses',       busesRoutes);
app.use('/api/routes',      routesRoutes);
app.use('/api/drivers',     driversRoutes);
app.use('/api/tickets',     ticketsRoutes);
app.use('/api/maintenance', maintenanceRoutes);
app.use('/api/troubles',    troublesRoutes);
app.use('/api/reports',     reportsRoutes);

// ── HEALTH CHECK ─────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    ok:      true,
    service: 'Thohoyandou Bus System API',
    version: '1.0.0',
    time:    new Date().toISOString(),
  });
});

// ── FALLBACK: serve index.html for any non-API route ─────────
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  } else {
    res.status(404).json({ ok: false, message: `Route ${req.method} ${req.path} not found.` });
  }
});

// ── GLOBAL ERROR HANDLER ──────────────────────────────────────
app.use(errorHandler);

// ── START SERVER ──────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚌 Thohoyandou Bus System`);
  console.log(`   App (Frontend)  → http://localhost:${PORT}`);
  console.log(`   API (Backend)   → http://localhost:${PORT}/api`);
  console.log(`   Health Check    → http://localhost:${PORT}/api/health`);
  console.log(`   Environment     → ${process.env.NODE_ENV || 'development'}\n`);
});
