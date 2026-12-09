# TeamUp — Hackathon Teammate Matching Platform

TeamUp is a full-stack MERN + Socket.io web application that helps hackathon participants discover complementary teammates, match mutually, chat in real time, and form balanced teams with strict capacity and safety guarantees.

---

## Key Features
- **Authentication & RBAC**: JWT + `httpOnly` cookie authentication (`BUILDER`, `ORGANISER`, `ADMIN`), bcryptjs password hashing, organiser approval workflow, and banned-user enforcement.
- **Builder Profiles & Skill Taxonomy**: Skills with 1–5 proficiency levels, performed roles (`FRONTEND`, `BACKEND`, `FULLSTACK`, `ML`, `DESIGN`, `MOBILE`, `DEVOPS`, `PITCH/PM`), needed roles, interests, availability slots, and privacy-gated contact links.
- **Transparent Compatibility Engine**: Weighted scoring (`40*C + 20*I + 20*A + 10*E + 10*P`) with human-readable "Why This Person" explanations and a 10-minute cached ranked discovery deck.
- **Tinder-Style Swipe & Mutual Matching**: Drag gestures, LIKE/PASS buttons, keyboard arrow shortcuts, 100/day swipe limit, 1/day PASS undo, and race-safe mutual matching (`pairKey` unique index).
- **Real-Time Socket.io Chat**: Persistent MongoDB messages, typing indicators, read receipts, unread badges, `clientId` deduplication, and reconnection handling.
- **Atomic Team Management**: Create teams, invite matched builders, accept/decline invitations (`409 TEAM_FULL` protection via atomic MongoDB `$expr` updates), leave teams, and transfer captaincy.
- **Safety & Admin Moderation**: Report and block users (hides matches, closes chat, removes from deck), rate limiting, Helmet, Zod validation, and Admin console for user bans, organiser approvals, report moderation, and skill taxonomy management.

---

## Technology Stack
- **Frontend**: React 18, Vite, JavaScript, Tailwind CSS, React Router DOM, Axios, Framer Motion, Socket.io-client, Lucide React
- **Backend**: Node.js, Express.js, MongoDB / Mongoose, Socket.io, JWT, bcryptjs, Zod, Helmet, express-rate-limit, CORS
- **Testing**: Vitest, Supertest

---

## Project Structure
```text
teamup/
  client/
    src/
      components/
      context/
      layouts/
      pages/
      services/
      utils/
  server/
    scripts/seed.js
    src/
      config/
      controllers/
      middleware/
      models/
      realtime/
      routes/
      services/
      utils/
      validators/
    tests/
  SPEC.md
  MATCHING.md
  PROMPTS.md
  README.md
```

---

## Environment Setup

### 1. Backend (`teamup/server/.env`)
Copy `server/.env.example` to `server/.env` and configure:
```env
PORT=5000
NODE_ENV=development
USE_DUMMY_DATA=true
MONGODB_URI=mongodb://127.0.0.1:27017/teamup
MONGODB_DUMMY_URI=mongodb://127.0.0.1:27017/teamup_dummy
JWT_SECRET=replace-with-a-long-random-secret-key
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
SERVER_URL=http://localhost:5000
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
```
For **MongoDB Atlas**, set `MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/teamup?retryWrites=true&w=majority`.

### Google & GitHub OAuth 2.0 Setup
1. **Google Cloud Console** (APIs & Services → Credentials → Create OAuth client ID → Web application):
   - Authorized redirect URI: `http://localhost:5000/api/v1/auth/google/callback` (or `<YOUR_BACKEND_URL>/api/v1/auth/google/callback`).
   - Copy Client ID & Client Secret into `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `teamup/server/.env`.
2. **GitHub Developer Settings** (OAuth Apps → New OAuth App):
   - Authorization callback URL: `http://localhost:5000/api/v1/auth/github/callback` (or `<YOUR_BACKEND_URL>/api/v1/auth/github/callback`).
   - Copy Client ID & Client Secret into `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` in `teamup/server/.env`.
3. Restart `teamup/server` after adding keys.

### Switching Between Dummy & Real Data
TeamUp separates dummy demo data (`teamup_dummy`) from your real user data (`teamup`) so toggling never overwrites real accounts:
- **Dummy / Demo Mode** (`USE_DUMMY_DATA=true` in `server/.env`): Connects to `MONGODB_DUMMY_URI`, auto-seeds 150 builders, 2 hackathons, 20 matches, and 10 teams if empty, and shows quick-fill demo accounts on `/login`.
- **Real Data Mode** (`USE_DUMMY_DATA=false` in `server/.env`): Connects to `MONGODB_URI`, seeds only the 25 base skills and 1 default admin account (if missing), hides demo login shortcuts, and starts with clean real user collections.
- Restart the backend server after changing `USE_DUMMY_DATA` in `server/.env`. (You can also update `VITE_USE_DUMMY_DATA` in `client/.env` as an initial fallback, though the UI reads the active mode directly from `GET /api/v1/config`.)

### 2. Frontend (`teamup/client/.env`)
Copy `client/.env.example` to `client/.env`:
```env
VITE_API_URL=http://localhost:5000/api/v1
VITE_SOCKET_URL=http://localhost:5000
VITE_USE_DUMMY_DATA=true
```

---

## Installation & Running Locally

### Install Dependencies
```bash
cd teamup/server
npm install

cd ../client
npm install
```

### Seed Demo Data
Inserts 25 skills, 150 builders (including Aman & Sara), 2 hackathon events, 20 matches with chat history, 10 teams, 3 reports, 1 admin, and 2 organisers:
```bash
cd teamup/server
npm run seed
```

### Start Development Servers
Terminal 1 (Backend):
```bash
cd teamup/server
npm run dev
```

Terminal 2 (Frontend):
```bash
cd teamup/client
npm run dev
```
Open `http://localhost:5173`.

---

## Demo Accounts

| Role | Name | Email | Password | Notes |
| --- | --- | --- | --- | --- |
| **Builder** | Aman Verma | `aman@teamup.dev` | `Builder@1234` | Has 2 matches, 1 pending team invite, and sees Sara in HackNova deck (~64%) |
| **Builder** | Sara Khan | `sara@teamup.dev` | `Builder@1234` | Complementary Backend builder for Aman |
| **Organiser (Approved)** | HackNova Organiser | `organiser@teamup.dev` | `Organiser@1234` | Can create & edit hackathons |
| **Organiser (Pending)** | Pending Campus Organiser | `pending.org@teamup.dev` | `Organiser@1234` | Blocked from creating events until Admin approves |
| **Admin** | TeamUp Admin | `admin@teamup.dev` | `Admin@1234` | Full moderation, approvals, bans, skills |

---

## Core API Endpoints (`/api/v1`)
- **Auth**: `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`
- **Profile & Skills**: `GET /profile/me`, `PUT /profile/me`, `GET /users/:id`, `GET /skills`, `POST /skills`, `PUT /skills/:id`, `DELETE /skills/:id`
- **Events & Deck**: `GET /events`, `POST /events`, `GET /events/:id`, `PUT /events/:id`, `POST /events/:id/join`, `POST /events/:id/leave`, `PUT /events/:id/requirements`, `GET /events/:id/deck`
- **Swipes & Matches**: `POST /events/:id/swipes`, `POST /swipes/undo`, `GET /swipes/status`, `GET /matches`, `GET /matches/:id`
- **Chat**: `GET /matches/:id/messages`, `POST /matches/:id/messages`, `POST /matches/:id/read`
- **Teams**: `GET /teams`, `POST /teams`, `GET /teams/:id`, `POST /teams/:id/invites`, `POST /invites/:id/respond`, `POST /teams/:id/join-requests`, `POST /join-requests/:id/respond`, `POST /teams/:id/leave`, `POST /teams/:id/transfer-captain`
- **Safety & Admin**: `POST /reports`, `POST /blocks`, `GET /blocks`, `DELETE /blocks/:blockedId`, `GET /admin/stats`, `GET /admin/users`, `PATCH /admin/users/:id/ban`, `PATCH /admin/organisers/:id/approve`, `GET /admin/reports`, `PATCH /admin/reports/:id`

---

## Testing Instructions

### Automated Tests (Vitest + Supertest)
Requires MongoDB running on `127.0.0.1:27017` (uses isolated `teamup_test` database):
```bash
cd teamup/server
npm test
```
Covers:
- `tests/score.test.js`: Aman & Sara `64` score verification, complementarity dominance, edge cases.
- `tests/api.integration.test.js`: Auth, RBAC, pending organiser approval, privacy gating, swipe/undo, chat deduplication, team lifecycle, report & block.
- `tests/concurrency.test.js`: Simultaneous mutual LIKEs (`Match.count === 1`) and simultaneous final team seat acceptance (`200` + `409 TEAM_FULL`).

### Manual Verification Checklist
1. Register a new builder -> complete onboarding -> join HackNova 2026 -> verify ranked deck shows compatibility scores & reasons.
2. Log in as `aman@teamup.dev` and `sara@teamup.dev` in two browser windows -> swipe LIKE on each other -> verify mutual match modal & real-time chat with typing indicator and read receipts -> refresh page to verify MongoDB persistence.
3. Accept/decline the incoming team invite on `/teams`, create a team, and test captaincy transfer or leaving.
4. Report or block a user and verify they disappear from matches, chat, and discovery deck.
5. Log in as `admin@teamup.dev` -> approve `pending.org@teamup.dev` and review open reports.

---

## Known Limitations
- Deck caching uses an in-memory `Map` with 10-minute TTL (single-instance Node.js process); for multi-instance horizontal scaling on Render, replace `deckCache.js` with Redis.
- Profile photos use external URLs or deterministic initials avatars rather than binary object-storage uploads (S3/Cloudinary).
