// middleware/errorHandler.js
// Central error handler — catches anything thrown or passed to next(err).

function errorHandler(err, req, res, next) {
  console.error(`[ERROR] ${req.method} ${req.path} →`, err.message);

  const status  = err.status || err.statusCode || 500;
  const message = err.message || 'Internal server error';

  res.status(status).json({ ok: false, message });
}

module.exports = errorHandler;
