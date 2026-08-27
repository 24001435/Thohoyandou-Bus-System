// middleware/auth.js
// Verifies the JWT token sent in the Authorization header.
// Usage:  router.get('/protected', auth(), handler)
//         router.get('/admin-only', auth('admin'), handler)

const jwt = require('jsonwebtoken');

/**
 * @param {string|string[]} [roles]  optional role(s) allowed to access the route
 */
function auth(roles) {
  return (req, res, next) => {
    const header = req.headers.authorization || '';
    const token  = header.startsWith('Bearer ') ? header.slice(7) : null;

    if (!token) {
      return res.status(401).json({ ok: false, message: 'No token provided. Please log in.' });
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = decoded;                    // { id, email, role, firstName, lastName }

      if (roles) {
        const allowed = Array.isArray(roles) ? roles : [roles];
        if (!allowed.includes(decoded.role)) {
          return res.status(403).json({ ok: false, message: 'Access denied. Insufficient permissions.' });
        }
      }

      next();
    } catch (err) {
      return res.status(401).json({ ok: false, message: 'Invalid or expired token. Please log in again.' });
    }
  };
}

module.exports = auth;
