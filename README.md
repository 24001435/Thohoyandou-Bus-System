# 🚌 Thohoyandou Bus System – Unified Setup

Frontend and backend run together from a **single folder** on a **single port (3000)**.

> **No C++ build tools required.** This version uses Node.js's built-in SQLite  
> (available in Node 22+), so `npm install` works on Windows without Visual Studio.

---

## ✅ Requirements

- **Node.js 22 or newer** — https://nodejs.org  
  *(You can check your version: `node -v`)*

---

## 🚀 Quick Start (3 Steps)

### Step 1 — Install dependencies
```bash
cd tbs-unified
npm install
```
No compilation errors — all packages are pure JavaScript.

### Step 2 — Seed the database (FIRST TIME ONLY)
```bash
npm run seed
```
Creates the SQLite database and fills it with demo users, buses, and routes.

### Step 3 — Start the server
```bash
npm run dev
```

Open your browser: **http://localhost:3000** ✅

---

## 🔑 Default Login Credentials

| Role      | Email                   | Password    |
|-----------|-------------------------|-------------|
| Admin     | admin@tbs.co.za         | admin123    |
| Driver    | john.m@tbs.co.za        | driver123   |
| Driver    | sarah.m@tbs.co.za       | driver456   |
| Passenger | passenger@tbs.co.za     | pass123     |

---

## 🌐 URLs

| What              | URL                                          |
|-------------------|----------------------------------------------|
| Login page        | http://localhost:3000                        |
| Register          | http://localhost:3000/pages/register.html    |
| API health check  | http://localhost:3000/api/health             |

---

## 📁 Folder Structure

```
tbs-unified/
├── server.js          ← Express server (serves API + frontend)
├── package.json
├── .env               ← Config (port, JWT secret, DB path)
├── database/
│   ├── db.js          ← SQLite setup (uses built-in node:sqlite)
│   └── seed.js        ← Demo data
├── routes/            ← API endpoints
├── middleware/        ← JWT auth, error handling
└── public/            ← Frontend (HTML/CSS/JS)
    ├── index.html     ← Login page
    ├── css/
    ├── js/data.js     ← Talks to the API
    └── pages/
        ├── admin-dashboard.html
        ├── driver-dashboard.html
        ├── passenger-dashboard.html
        └── register.html
```

---

## ⚙️ Configuration (.env)

```env
PORT=3000
JWT_SECRET=change_this_to_a_long_random_string
JWT_EXPIRES_IN=24h
DB_PATH=./database/tbs.db
FRONTEND_ORIGIN=http://localhost:3000
```

---

## 🔁 Reset All Data

```bash
del database\tbs.db     # Windows
npm run seed
npm run dev
```

---

## 🛑 Stop the Server

Press `Ctrl + C` in the terminal.
