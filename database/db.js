// database/db.js
// Uses Node.js built-in SQLite (node:sqlite) — available in Node 22+.
// No npm install needed, no C++ compilation, works on Windows/Mac/Linux.

const { DatabaseSync } = require('node:sqlite');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const DB_PATH = process.env.DB_PATH || './database/tbs.db';
const dbPath = path.resolve(DB_PATH);
const dbDir = path.dirname(dbPath);

// Ensure the database directory exists so SQLite can create the file
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

// Open (or create) the database file
const db = new DatabaseSync(dbPath);

// Enable WAL mode and foreign keys
db.exec("PRAGMA journal_mode = WAL");
db.exec("PRAGMA foreign_keys = ON");

// ── CREATE TABLES ─────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    first_name  TEXT    NOT NULL,
    last_name   TEXT    NOT NULL,
    email       TEXT    NOT NULL UNIQUE,
    phone       TEXT,
    password    TEXT    NOT NULL,
    role        TEXT    NOT NULL CHECK(role IN ('admin','driver','passenger')),
    created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS buses (
    id               TEXT    PRIMARY KEY,
    route_name       TEXT    NOT NULL,
    destination      TEXT    NOT NULL,
    status           TEXT    NOT NULL DEFAULT 'active'
                             CHECK(status IN ('active','on-route','maintenance','inactive')),
    total_seats      INTEGER NOT NULL DEFAULT 45,
    available_seats  INTEGER NOT NULL DEFAULT 45,
    mileage          INTEGER NOT NULL DEFAULT 0,
    next_maintenance TEXT,
    driver_id        INTEGER REFERENCES users(id) ON DELETE SET NULL,
    lat              REAL,
    lng              REAL,
    created_at       TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at       TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS routes (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    name         TEXT    NOT NULL,
    destination  TEXT    NOT NULL,
    stops        TEXT    NOT NULL,
    dep_times    TEXT    NOT NULL,
    duration_min INTEGER NOT NULL DEFAULT 0,
    created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS bus_routes (
    bus_id    TEXT REFERENCES buses(id) ON DELETE CASCADE,
    route_id  INTEGER REFERENCES routes(id) ON DELETE CASCADE,
    PRIMARY KEY (bus_id, route_id)
  );

  CREATE TABLE IF NOT EXISTS tickets (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    ref         TEXT    NOT NULL UNIQUE,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    bus_id      TEXT    NOT NULL REFERENCES buses(id),
    route_id    INTEGER NOT NULL REFERENCES routes(id),
    dep_date    TEXT    NOT NULL,
    dep_time    TEXT    NOT NULL,
    seats       INTEGER NOT NULL DEFAULT 1,
    status      TEXT    NOT NULL DEFAULT 'confirmed'
                        CHECK(status IN ('confirmed','cancelled','used')),
    created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS maintenance (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    bus_id      TEXT    NOT NULL REFERENCES buses(id) ON DELETE CASCADE,
    type        TEXT    NOT NULL,
    description TEXT,
    mileage_at  INTEGER,
    service_date TEXT   NOT NULL,
    severity    TEXT    NOT NULL DEFAULT 'medium'
                        CHECK(severity IN ('low','medium','high')),
    resolved    INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS trouble_alerts (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    bus_id      TEXT    NOT NULL REFERENCES buses(id) ON DELETE CASCADE,
    type        TEXT    NOT NULL
                        CHECK(type IN ('Delayed','Breakdown','Congestion','Other')),
    message     TEXT    NOT NULL,
    location    TEXT,
    reported_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    resolved    INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    resolved_at TEXT
  );

  CREATE TABLE IF NOT EXISTS driver_profiles (
    user_id      INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    license_no   TEXT,
    shift        TEXT,
    experience   INTEGER DEFAULT 0,
    bus_id       TEXT    REFERENCES buses(id) ON DELETE SET NULL,
    updated_at   TEXT    NOT NULL DEFAULT (datetime('now'))
  );
`);

// ── COMPATIBILITY SHIM ────────────────────────────────────────
// node:sqlite uses slightly different method names than better-sqlite3.
// This shim wraps the API so all existing route files work unchanged.

const originalPrepare = db.prepare.bind(db);

db.prepare = function(sql) {
  const stmt = originalPrepare(sql);

  // node:sqlite uses .get() / .all() / .run() but named params use
  // plain objects — same as better-sqlite3. The key difference is
  // lastInsertRowid lives on the result object, not the statement.
  const wrapped = {
    _stmt: stmt,

    get(...args) {
      return stmt.get(...args) ?? null;
    },

    all(...args) {
      return stmt.all(...args);
    },

    run(...args) {
      const result = stmt.run(...args);
      // Mimic better-sqlite3: return { lastInsertRowid, changes }
      return {
        lastInsertRowid: result.lastInsertRowid,
        changes:         result.changes,
      };
    },
  };
  return wrapped;
};

// node:sqlite transaction support
db.transaction = function(fn) {
  return function(...args) {
    db.exec('BEGIN');
    try {
      const result = fn(...args);
      db.exec('COMMIT');
      return result;
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  };
};

// db.pragma shim — node:sqlite uses db.exec for pragmas
db.pragma = function(statement) {
  db.exec('PRAGMA ' + statement);
};

module.exports = db;
