# Rasoi: Restaurant Process Management System (v2)

Multi-restaurant platform with a mobile-first React UI. Stack: React + Vite (JavaScript), React Router, Lucide icons,
Node.js + Express, MongoDB + Mongoose, Socket.IO. No TypeScript, no React Native, no UI framework.

```
backend/    Express API, Mongoose models, Socket.IO
frontend/   React web app (feels like a mobile app, works in any browser)
```

## Run it

Requires Node 18+ and MongoDB.

```bash
# 1. Backend
cd backend
cp .env.example .env          # set MONGO_URI and a long random JWT_SECRET
npm install
npm run seed                  # optional demo restaurant (see "Demo logins")
npm run create-master         # see "Master Admin" below
npm run dev                   # http://localhost:5000

# 2. Frontend (new terminal)
cd frontend
cp .env.example .env          # leave empty in development
npm install
npm run dev                   # http://localhost:5173
```

Production: `npm run build` in `frontend/`, serve `dist/`, and set `VITE_API_URL` (e.g. `https://api.example.com/api`) and
`VITE_SOCKET_URL` (e.g. `https://api.example.com`). Put the frontend origin in the backend's `CLIENT_ORIGIN`.

### Master Admin
Private URL: **`/master`** (not linked anywhere in the app). It has its own login, token and signing key.
Create the account once with
`MASTER_USERNAME=admin MASTER_PASSWORD='StrongPass123' npm run create-master`
(or set `MASTER_ADMIN_USERNAME` / `MASTER_ADMIN_PASSWORD` in `.env` for a one-time bootstrap on first login).
The password is stored as a bcrypt hash and can be changed in Master → Settings.

### Demo logins (after `npm run seed`)
Owner `demo.owner` / `Owner@1234`, Waiter `demo.amit` / `Waiter@1234`, Kitchen `demo.rohit` / `Kitchen@1234`.
Login needs only a Login ID and password. The restaurant is found from the user's record.

## What changed from the previous version

**Backend**
- Login no longer asks for a restaurant code. Login IDs are unique across the platform.
- Forced password change after account creation or owner reset; resets and deactivation end open sessions immediately.
- Staff: Deactivate, Reset Login (one-time password), soft Delete (record kept, login blocked, ID freed).
- Owner is read-only on orders: only kitchen and waiter can change order status (enforced in routes and controller).
- Item-level notes and item-level status (`new / preparing / ready / served / cancelled`). Order status is derived from its dishes.
  Cancelled dishes stay in history and are excluded from the bill. Old orders without item status still work.
- Floors with named sections and optional background image (new `floors` collection, migrated automatically from the old lists).
- Menu item photos (`imageUrl`) and image uploads stored in MongoDB (`assets` collection, served at `/api/assets/:id`).
- Dashboard: today / week / month sales, change vs previous period, chart series, top items, staff performance (all aggregated from real data).
- Recent Activity and the notification bell return successful payments only.
- Master Admin: stats, restaurants (search, filter, create with owner, activate/deactivate with confirmation), users,
  reports, notifications, change password, audit log (`platformlogs`). The old env-only master login is replaced by a hashed DB account.
- Dead CommonJS files from earlier generations were removed.

**Frontend** (rebuilt on one design system, same API contracts)
- Owner: Dashboard, Floor & Tables (visual plan, drag to arrange, saved to backend), read-only Orders (4 tabs),
  Menu (existing layout kept; added photos, search, category filter, contained list), Team, Billing, Activity, Settings.
- Waiter: floor plan, seat sheet (guests default to capacity, occasions), one Orders / Order Details screen per table,
  Orders list with search by table (shows "Not Ordered Yet"), filter, Mark served, cleaning, profile popup, settings.
- Kitchen: New / Preparing / Ready, quantity above 2 shows `*`, prominent item notes, waiting timers, priority highlight,
  per-dish Ready, cancel dish, silent visual alert for new orders.
- Master: separate shell and bottom nav (Dashboard, Restro, Reports, Settings).

**Waiter extras added:** My tables filter, Quick Repeat (re-add earlier dishes or repeat last order), edit or cancel a dish
before the kitchen accepts it, order timeline (Placed → Preparing → Ready → Served), payment status chips, table transfer,
per-dish and per-order notes. Payment status shows Unpaid / UPI pending / Paid; partial payments are not supported by the
current billing model, so they are not shown.

## Real-time
Socket.IO: each connection joins only its own restaurant room (verified against the database). The server sends a `sync`
signal and screens refetch, so MongoDB stays the source of truth. Named events: `order:new` (kitchen banner),
`order:ready` (silent toast for waiters), `payment:success`. No sounds anywhere.

## Security notes
- Restaurant id always comes from the authenticated user record, never from the request.
- All passwords are bcrypt-hashed; one-time passwords are shown once and never stored in plain text.
- JWTs carry a token version; reset, deactivate, delete or password change invalidates older tokens.
- Login endpoints are rate-limited per IP (in memory; use a shared store if you run several servers; set Express
  `trust proxy` when behind a proxy so the real client IP is used).
- Uploaded images are public by unguessable id (needed for `<img>` tags); only PNG/JPG/WEBP up to 1.5 MB are accepted.

## Tests
`cd backend && npm test` runs unit tests for bill math, bill line merging and order-status derivation.

## Notes
- Low stock alerts are not shown: there is no inventory system, so they would be fabricated.
- Recent Activity shows payments only, as specified (the older mock-up also listed table availability events).
- The previous upload contained a real `.env`. It is not included here. Rotate any secrets that were in it.
