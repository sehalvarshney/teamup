# TeamUp Development Prompts & Architectural Notes (`PROMPTS.md`)

This document records the core architectural decisions and prompts used while building TeamUp autonomously.

## 1. Architecture & Data Integrity Decisions
- **Separated Express `app` (`src/app.js`) from HTTP/Socket server (`src/server.js`)** so Supertest integration & concurrency tests run directly against the real Express middleware, validators, and MongoDB indexes without port conflicts.
- **Database-enforced invariants**:
  - `Swipe`: unique index `{ eventId: 1, swiperId: 1, targetId: 1 }`
  - `Match`: sorted `users` array + unique `pairKey = "${eventId}:${u1}:${u2}"` + `11000` duplicate-key recovery for concurrent mutual LIKEs
  - `Message`: unique compound index `{ matchId: 1, senderId: 1, clientId: 1 }` for idempotent real-time/REST deduplication
  - `Team`: partial unique multikey index `{ eventId: 1, 'members.userId': 1 }` on active statuses (`FORMING`, `FULL`, `LOCKED`) + atomic `findOneAndUpdate` with `$expr: { $lt: [{ $size: '$members' }, '$maxSize'] }` so the final team seat can never be double-booked
  - `Block`: unique `{ blockerId: 1, blockedId: 1 }` + immediate match hiding (`HIDDEN_BY_BLOCK`) and deck cache invalidation

## 2. Privacy & Security Design
- Contact links (`email`, `githubUrl`, `linkedinUrl`, `portfolioUrl`) are stripped in `sanitizeUser()` unless the viewer is self, an `ADMIN`, or shares an `ACTIVE` non-blocked `Match`.
- Socket.io authenticates every connection via JWT (`teamup_token` httpOnly cookie or handshake auth token) and re-verifies match membership and block status on every `chat:join`, `chat:message`, `chat:typing`, and `chat:read` event.
- `ORGANISER` accounts register with `organiserStatus: 'PENDING'` and cannot create or edit events until approved by an `ADMIN`.

## 3. UI/UX & Responsive System
- Built mobile-first for `360px` viewports with a sticky top bar + mobile bottom tab bar and `overflow-x-hidden` around draggable Framer Motion swipe cards.
- Native `<dialog>` elements (`showModal()`) power the Match Celebration and Report/Block modals with built-in focus containment, `Esc` dismissal, and `overscroll-behavior: contain`.
