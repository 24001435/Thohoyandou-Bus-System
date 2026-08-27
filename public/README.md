# Thohoyandou Bus System
## Limpopo Public GPS Bus Tracking Website

---

## 📁 Project Structure

```
thohoyandou-bus-system/
├── index.html                    ← Login page (entry point)
├── css/
│   ├── style.css                 ← Main stylesheet (dashboards)
│   └── login.css                 ← Login & register styles
├── js/
│   └── data.js                   ← Shared data store & utilities
├── pages/
│   ├── passenger-dashboard.html  ← Passenger view
│   ├── admin-dashboard.html      ← Admin fleet management
│   ├── driver-dashboard.html     ← Driver view
│   └── register.html             ← New user registration
└── README.md
```

---

## 🚀 How to Run

### Option 1 – VS Code Live Server (Recommended)
1. Open the folder in VS Code
2. Install the **Live Server** extension (by Ritwick Dey)
3. Right-click `index.html` → **Open with Live Server**
4. Browser opens at `http://127.0.0.1:5500`

### Option 2 – Direct File Open
Open `index.html` directly in any modern browser (Chrome, Edge, Firefox).

---

## 👤 User Roles & Demo Login

| Role       | Email                    | Password    | Dashboard                    |
|------------|--------------------------|-------------|------------------------------|
| Admin      | admin@tbs.co.za          | admin123    | Admin Fleet Management       |
| Driver     | driver@tbs.co.za         | driver123   | Driver Route & Schedule      |
| Passenger  | passenger@tbs.co.za      | pass123     | Passenger Booking & Tracking |

> Click the **"Quick access for testing"** buttons on the login page for one-click demo login.

---

## ✅ Features Implemented

### Authentication
- Role-based login (Admin / Driver / Passenger)
- Role selector with visual toggle
- Demo accounts for quick testing
- Session stored in `sessionStorage`

### Passenger Dashboard
- Real-time bus status cards (On Time / Delayed / Departed)
- Search by route or destination
- Ticket booking modal (route, date, time, seats)
- My Trips history
- Departure alerts (upcoming + trouble)
- Live tracking map (placeholder – ready for Google Maps API)
- Traffic congestion info
- Full timetable/schedule view

### Admin Dashboard
- Fleet overview (stats: total buses, active, maintenance, available drivers)
- Add / remove buses
- Assign / reassign drivers to buses
- Maintenance alert tracking with "Flag Bus" action
- Log maintenance activities with history table
- Driver management (add, view, remove, assign)
- Route & schedule management (add, edit, remove routes)
- Trouble alert management (report + resolve)
- Reports module (6 report types)

### Driver Dashboard
- Current assignment (bus ID, route, shift)
- Route stops timeline with current position
- Today's trip schedule
- Issue reporting form (sent to admin)
- Profile + weekly stats

---

## 🔌 Connecting Real GPS / Google Maps

To enable live GPS tracking:

1. Get a **Google Maps JavaScript API** key from https://console.cloud.google.com
2. In `passenger-dashboard.html` and `driver-dashboard.html`, replace the `.map-area` div with:

```html
<div id="map" style="width:100%;height:100%;"></div>
<script async defer
  src="https://maps.googleapis.com/maps/api/js?key=YOUR_API_KEY&callback=initMap">
</script>
```

3. Add bus marker coordinates from `TBS.buses[].lat` and `TBS.buses[].lng`

---

## 🛠 Tech Stack

- **HTML5** – Semantic markup
- **CSS3** – Custom properties, Flexbox, Grid, animations
- **Vanilla JavaScript** – No frameworks, no build step required
- **Google Fonts** – Outfit + DM Sans
- **Data** – In-memory JS data store (`js/data.js`)

---

## 📸 Thohoyandou Background Image

The hero banners and login page use the iconic **Thohoyandou Big Pot** sculpture image from Wikimedia Commons. To use a local image:

1. Save your image to `assets/thohoyandou.jpg`
2. In `css/style.css` and `css/login.css`, change the URL:
   ```css
   url('../assets/thohoyandou.jpg') center/cover no-repeat
   ```

---

## 📦 To Add a Database (Backend)

For production, connect to a backend:
- **PHP + MySQL** – RESTful API endpoints
- **Node.js + Express** – JSON API
- **Firebase** – Real-time database (great for live tracking)
- **Supabase** – PostgreSQL + realtime

Replace `js/data.js` mock data with `fetch()` calls to your API.
