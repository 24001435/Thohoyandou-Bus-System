// database/seed.js
// Run once with:  node database/seed.js
// Seeds the database with default admin, demo drivers/passengers, buses, and routes.

const bcrypt = require('bcryptjs');
const db     = require('./db');

console.log('Seeding database...');
db.exec("PRAGMA foreign_keys = OFF");

function password(p) { return bcrypt.hashSync(p, 10); }

const insertUser = db.prepare('INSERT OR IGNORE INTO users (first_name, last_name, email, phone, password, role) VALUES (?, ?, ?, ?, ?, ?)');
const users = [
  ['System',    'Admin',           'admin@tbs.co.za',     '0150000001', password('admin123'),  'admin'],
  ['Mulungisi', 'Rikhotso',        'mulungisi.r@tbs.co.za', '0723456789', password('driver123'), 'driver'],
  ['Mpedi',     'Kola',            'mpedi.k@tbs.co.za',   '0835678901', password('driver456'), 'driver'],
  ['Nhlalala',  'Makhubela',       'nhlalala.m@tbs.co.za','0612345678', password('driver789'), 'driver'],
  ['Karabo',    'Mudau',           'karabo.m@tbs.co.za',  '0798901234', password('driver000'), 'driver'],
  ['Passenger', 'User',            'passenger@tbs.co.za', '0790000001', password('pass123'),   'passenger'],
];
for (const u of users) insertUser.run(...u);

const getUser = db.prepare('SELECT id FROM users WHERE email = ?');
const johnId  = getUser.get('mulungisi.r@tbs.co.za')?.id;
const sarahId = getUser.get('mpedi.k@tbs.co.za')?.id;
const davidId = getUser.get('nhlalala.m@tbs.co.za')?.id;
const annahId = getUser.get('karabo.m@tbs.co.za')?.id;

const insertBus = db.prepare('INSERT OR IGNORE INTO buses (id, route_name, destination, status, total_seats, available_seats, mileage, next_maintenance, driver_id, lat, lng) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
const buses = [
  ['ENOS', 'Route 1', 'Thavhani Mall', 'active',      45, 11, 12000, '2026-06-01', johnId,  -22.9614, 30.4794],
  ['PHADZIRI', 'Route 2', 'Makhado',      'maintenance', 45, 45,  8500, '2026-05-15', sarahId, -22.9587, 30.4756],
  ['NETSHITUNI', 'Route 3', 'Sibasa',       'on-route',    40,  8, 23400, '2026-07-10', davidId, -22.9701, 30.4812],
  ['MULAUDZI', 'Route 4', 'Malamulele',   'active',      50, 20, 15600, '2026-06-20', annahId, -22.9550, 30.4700],
];
for (const b of buses) insertBus.run(...b);

const insertProfile = db.prepare('INSERT OR IGNORE INTO driver_profiles (user_id, license_no, shift, experience, bus_id) VALUES (?, ?, ?, ?, ?)');
const profiles = [
  [johnId,  'LIC-001', 'Morning (05:00–13:00)',   5, 'ENOS'],
  [sarahId, 'LIC-002', 'Afternoon (13:00–21:00)', 3, 'PHADZIRI'],
  [davidId, 'LIC-003', 'Morning (05:00–13:00)',   7, 'NETSHITUNI'],
  [annahId, 'LIC-004', 'Afternoon (13:00–21:00)', 2, 'MULAUDZI'],
];
for (const p of profiles) insertProfile.run(...p);

const insertRoute = db.prepare('INSERT OR IGNORE INTO routes (name, destination, stops, dep_times, duration_min) VALUES (?, ?, ?, ?, ?)');
const routes = [
  ['Route 1', 'Thavhani Mall', JSON.stringify(['Thohoyandou Terminal','Shoprite Hub','University Gate','Thavhani Mall']),    JSON.stringify(['06:00','08:00','10:30','13:00','15:30','17:45']), 45],
  ['Route 2', 'Makhado',     JSON.stringify(['Thohoyandou Terminal','Elim Hospital','Louis Trichardt','Makhado']),            JSON.stringify(['07:00','12:00','16:00']), 90],
  ['Route 3', 'Sibasa',      JSON.stringify(['Thohoyandou Terminal','Vhembe Mall','Sibasa Clinic','Sibasa']),                 JSON.stringify(['06:30','09:00','11:30','14:00','16:30']), 30],
  ['Route 4', 'Malamulele',  JSON.stringify(['Thohoyandou Terminal','Nandoni Dam','Malamulele Hospital','Malamulele']),       JSON.stringify(['07:30','13:30']), 75],
];
for (const r of routes) insertRoute.run(...r);

const insertMaint = db.prepare('INSERT OR IGNORE INTO maintenance (bus_id, type, description, mileage_at, service_date, severity) VALUES (?, ?, ?, ?, ?, ?)');
const maint = [
  ['PHADZIRI', 'Engine Service', 'Full engine overhaul required', 8500,  '2026-05-15', 'high'],
  ['ENOS', 'Tyre Rotation',  'Routine tyre check',           12000, '2026-06-01', 'low'],
];
for (const m of maint) insertMaint.run(...m);

const insertTrouble = db.prepare('INSERT OR IGNORE INTO trouble_alerts (bus_id, type, message, location) VALUES (?, ?, ?, ?)');
const troubles = [
  ['NETSHITUNI', 'Congestion', 'Heavy traffic near Nandoni Dam, expect 15 min delay',       'N1 near Nandoni Dam'],
  ['ENOS', 'Delayed',    'Bus running 10 minutes late due to passenger overload',      'Shoprite Hub'],
  ['PHADZIRI', 'Breakdown',  'Engine fault — bus is off the road pending repair',          'Thohoyandou Terminal'],
];
for (const t of troubles) insertTrouble.run(...t);

console.log(' Database seeded successfully!');
db.exec("PRAGMA foreign_keys = ON");
console.log('');
console.log(' Login credentials:');
console.log('   Admin     → admin@tbs.co.za      / admin123');
console.log('   Driver    → mulungisi.r@tbs.co.za  / driver123');
console.log('   Driver    → mpedi.k@tbs.co.za       / driver456');
console.log('   Passenger → passenger@tbs.co.za  / pass123');