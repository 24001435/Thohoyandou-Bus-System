// ── THOHOYANDOU BUS SYSTEM – FRONTEND API CLIENT ──────────────
// All data now comes from the Node.js + Express backend.
// Backend URL: change API_BASE if your server runs on a different port.

window.TBS = window.TBS || {};

TBS.API_BASE = '/api';  // Relative URL — works on any host/port

// ── SESSION HELPERS (token stored in sessionStorage) ──────────
TBS.getToken   = () => sessionStorage.getItem('tbs_token');
TBS.getSession = () => {
  const s = sessionStorage.getItem('tbs_session');
  return s ? JSON.parse(s) : null;
};
TBS.setSession = (token, user) => {
  sessionStorage.setItem('tbs_token', token);
  sessionStorage.setItem('tbs_session', JSON.stringify(user));
};
TBS.logout = () => {
  sessionStorage.removeItem('tbs_token');
  sessionStorage.removeItem('tbs_session');
  window.location.href = '../index.html';
};
TBS.requireAuth = (expectedRole) => {
  const session = TBS.getSession();
  if (!session) { window.location.href = '../index.html'; return null; }
  if (expectedRole && session.role !== expectedRole) { window.location.href = '../index.html'; return null; }
  return session;
};

// ── CORE FETCH WRAPPER ────────────────────────────────────────
// Attaches the JWT token to every request automatically.
TBS.api = async function(path, options = {}) {
  const token = TBS.getToken();
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (token) headers['Authorization'] = 'Bearer ' + token;

  const res = await fetch(TBS.API_BASE + path, { ...options, headers });
  const data = await res.json();

  if (!res.ok) throw new Error(data.message || 'Request failed');
  return data;
};

// ── AUTH ──────────────────────────────────────────────────────
TBS.loginUser = async function(email, password, role) {
  try {
    const data = await TBS.api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, role }),
    });
    const now = new Date();
    const user = {
      ...data.user,
      firstName:          data.user.first_name || data.user.firstName,
      lastName:           data.user.last_name  || data.user.lastName,
      id:       data.user.id,
      fullName: (data.user.first_name || data.user.firstName) + ' ' + (data.user.last_name || data.user.lastName),
      loginTimeFormatted: now.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      loginDateFormatted: now.toLocaleDateString('en-ZA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
    };
    TBS.setSession(data.token, user);
    return { ok: true, user };
  } catch (err) {
    return { ok: false, msg: err.message };
  }
};

TBS.registerUser = async function(data) {
  try {
    const res = await TBS.api('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        firstName: data.firstName,
        lastName:  data.lastName,
        email:     data.email,
        password:  data.password,
        phone:     data.phone || '',
        role:      data.role,
      }),
    });
    return { ok: true, user: res.user };
  } catch (err) {
    return { ok: false, msg: err.message };
  }
};

// ── BUSES ─────────────────────────────────────────────────────
TBS.getBuses          = () => TBS.api('/buses');
TBS.getAvailableBuses = () => TBS.api('/buses/available');
TBS.getBus            = (id) => TBS.api('/buses/' + id);
TBS.addBus            = (d)  => TBS.api('/buses', { method: 'POST', body: JSON.stringify(d) });
TBS.updateBus         = (id, d) => TBS.api('/buses/' + id, { method: 'PUT', body: JSON.stringify(d) });
TBS.setBusStatus      = (id, status) => TBS.api('/buses/' + id + '/status', { method: 'PATCH', body: JSON.stringify({ status }) });
TBS.assignDriver      = (busId, driverId) => TBS.api('/buses/' + busId + '/driver', { method: 'PATCH', body: JSON.stringify({ driverId }) });
TBS.deleteBus         = (id) => TBS.api('/buses/' + id, { method: 'DELETE' });

// ── ROUTES ────────────────────────────────────────────────────
TBS.getRoutes  = ()      => TBS.api('/routes');
TBS.getRoute   = (id)    => TBS.api('/routes/' + id);
TBS.addRoute   = (d)     => TBS.api('/routes', { method: 'POST', body: JSON.stringify(d) });
TBS.updateRoute= (id, d) => TBS.api('/routes/' + id, { method: 'PUT', body: JSON.stringify(d) });
TBS.deleteRoute= (id)    => TBS.api('/routes/' + id, { method: 'DELETE' });

// ── DRIVERS ───────────────────────────────────────────────────
TBS.getDrivers       = ()      => TBS.api('/drivers');
TBS.getDriver        = (id)    => TBS.api('/drivers/' + id);
TBS.updateDriverProfile = (id, d) => TBS.api('/drivers/' + id + '/profile', { method: 'PUT', body: JSON.stringify(d) });
TBS.deleteDriver     = (id)    => TBS.api('/drivers/' + id, { method: 'DELETE' });

// ── TICKETS ───────────────────────────────────────────────────
TBS.getTickets    = ()   => TBS.api('/tickets');
TBS.bookTicket    = (d)  => TBS.api('/tickets', { method: 'POST', body: JSON.stringify(d) });
TBS.cancelTicket  = (id) => TBS.api('/tickets/' + id + '/cancel', { method: 'PATCH' });

// ── MAINTENANCE ───────────────────────────────────────────────
TBS.getMaintenance       = ()     => TBS.api('/maintenance');
TBS.getMaintenanceAlerts = ()     => TBS.api('/maintenance/alerts');
TBS.logMaintenance       = (d)    => TBS.api('/maintenance', { method: 'POST', body: JSON.stringify(d) });
TBS.resolveMaintenance   = (id)   => TBS.api('/maintenance/' + id + '/resolve', { method: 'PATCH' });
TBS.deleteMaintenance    = (id)   => TBS.api('/maintenance/' + id, { method: 'DELETE' });

// ── TROUBLE ALERTS ────────────────────────────────────────────
TBS.getTroubles    = ()   => TBS.api('/troubles');
TBS.reportTrouble  = (d)  => TBS.api('/troubles', { method: 'POST', body: JSON.stringify(d) });
TBS.resolveTrouble = (id) => TBS.api('/troubles/' + id + '/resolve', { method: 'PATCH' });

// ── REPORTS ───────────────────────────────────────────────────
TBS.reportFleet       = () => TBS.api('/reports/fleet');
TBS.reportDrivers     = () => TBS.api('/reports/drivers');
TBS.reportTickets     = () => TBS.api('/reports/tickets');
TBS.reportMaintenance = () => TBS.api('/reports/maintenance');
TBS.reportTroubles    = () => TBS.api('/reports/troubles');

// ── UI UTILITIES ──────────────────────────────────────────────
TBS.getStatusBadge = function(status) {
  const map = { 'active':'badge-active','on-route':'badge-on-route','maintenance':'badge-maintenance','inactive':'badge-inactive','on-time':'badge-on-time','delayed':'badge-delayed','departed':'badge-departed','scheduled':'badge-on-route','on-duty':'badge-on-time','off-duty':'badge-departed','available':'badge-on-route' };
  const labels = { 'active':'Active','on-route':'On Route','maintenance':'Maintenance','inactive':'Inactive','on-time':'On Time','delayed':'Delayed','departed':'Departed','scheduled':'Scheduled','on-duty':'On Duty','off-duty':'Off Duty','available':'Available' };
  return '<span class="status-badge ' + (map[status]||'') + '">' + (labels[status]||status) + '</span>';
};

TBS.toast = function(msg, type) {
  type = type || '';
  const c = document.getElementById('toastContainer'); if (!c) return;
  const t = document.createElement('div');
  t.className = 'toast toast-' + type;
  t.innerHTML = '<span>' + (type==='success'?'✅':type==='error'?'❌':type==='warning'?'⚠️':'ℹ️') + '</span> ' + msg;
  c.appendChild(t); setTimeout(function(){ t.remove(); }, 3500);
};

TBS.navbar = function(role, subtitle) {
  const session  = TBS.getSession();
  const userName = session ? session.fullName : 'User';
  const loginTime= session ? session.loginTimeFormatted : '';
  const loginDate= session ? session.loginDateFormatted : '';
  const initials = session ? (session.firstName.charAt(0) + session.lastName.charAt(0)).toUpperCase() : '?';
  return '\n  <nav class="navbar">\n    <div class="navbar-brand">\n      <div class="logo-icon">🚌</div>\n      <div class="brand-text"><h3>Thohoyandou Bus System</h3><span>' + subtitle + '</span></div>\n    </div>\n    <div class="navbar-right">\n          <button class="logout-btn" onclick="TBS.logout()">↩ Logout</button>\n    </div>\n  </nav>';
};

// ── GOOGLE MAPS INTEGRATION ──────────────────────────────────
TBS.initGoogleMap = function(containerId, buses) {
  if (typeof google === 'undefined') {
    document.getElementById(containerId).innerHTML = '<div style="text-align:center;padding:60px 20px;color:#6b7280;"><div style="font-size:48px;margin-bottom:12px;">🗺️</div><p style="font-weight:600;margin-bottom:6px;">Google Maps API Key Required</p><p style="font-size:13px;">Add your key to the script tag. See HOW-TO-CHANGE-BACKGROUNDS.html.</p></div>';
    return;
  }
  const center = { lat: -22.96, lng: 30.48 };
  const map = new google.maps.Map(document.getElementById(containerId), { zoom: 13, center, mapTypeId: 'roadmap' });
  buses.forEach(function(bus) {
    if (!bus.lat || !bus.lng) return;
    const color = bus.status === 'maintenance' || bus.status === 'inactive' ? '#dc2626' : bus.status === 'on-route' ? '#1a56db' : '#16a34a';
    const marker = new google.maps.Marker({ position: { lat: bus.lat, lng: bus.lng }, map, title: bus.route_name + ' - ' + bus.destination, icon: { path: google.maps.SymbolPath.CIRCLE, scale: 14, fillColor: color, fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2.5 }, animation: google.maps.Animation.DROP });
    const info = new google.maps.InfoWindow({ content: '<b>' + bus.route_name + '</b><br>' + bus.destination + '<br><small>Bus: ' + bus.id + ' | Status: ' + bus.status + ' | Seats: ' + bus.available_seats + '/' + bus.total_seats + '</small>' });
    marker.addListener('click', function(){ info.open(map, marker); });
  });
  return map;
};
