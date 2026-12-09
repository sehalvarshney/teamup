# TeamUp — P0 MVP Technical Specification & Acceptance Checklist

## 1. Overview
TeamUp is a full-stack hackathon teammate matching platform that pairs complementary builders using a transparent compatibility engine, real-time Socket.io chat, atomic team formation, and role-based moderation/safety controls.

## 2. Technology Stack
- **Frontend**: React 18, Vite, JavaScript, Tailwind CSS, React Router DOM, Axios, Framer Motion, Socket.io-client, React Context API, Lucide React
- **Backend**: Node.js, Express.js, Mongoose (MongoDB), Socket.io, JWT (`jsonwebtoken`), `bcryptjs`, Zod, Helmet, `express-rate-limit`, CORS, `cookie-parser`
- **Testing**: Vitest, Supertest

## 3. Roles & RBAC
- `BUILDER`: profile management, join/leave hackathons, discovery deck, LIKE/PASS/Undo, mutual matches, real-time chat, create/join teams, invite matched users, report & block users.
- `ORGANISER`: create & manage own hackathons, define team size rules & themes (restricted to `organiserStatus === 'APPROVED'`).
- `ADMIN`: manage users (ban/unban), approve/reject organiser accounts, review & resolve safety reports, manage skill taxonomy.

## 4. Compatibility Formula
$$\text{Score} = 40C + 20I + 20A + 10E + 10P$$
- $C$ (Complementarity): average of $\text{covered}(A.\text{needs}, B.\text{roles})$ and $\text{covered}(B.\text{needs}, A.\text{roles})$.
- $I$ (Interests): Jaccard similarity of interests.
- $A$ (Availability): Jaccard similarity of availability slots.
- $E$ (Experience Balance): $1 - |E_A - E_B| / 4$.
- $P$ (Proximity): same college = 1.0, same city = 0.6, remote = 0.3.

## 5. Concurrency & Security Guarantees
- **Mutual Matching**: `Match` stores sorted `users` and unique `pairKey = "${eventId}:${u1}:${u2}"`. Concurrent mutual LIKEs recover gracefully from MongoDB `11000` duplicate-key error and return the single canonical match.
- **Team Capacity**: `addMemberAtomically` uses `Team.findOneAndUpdate` with `$expr: { $lt: [{ $size: '$members' }, '$maxSize'] }` and a partial unique multikey index `{ eventId: 1, 'members.userId': 1 }` for active teams (`FORMING`, `FULL`, `LOCKED`). Stale invitations return `409 TEAM_FULL`.
- **Message Deduplication**: `Message` enforces unique compound index `{ matchId: 1, senderId: 1, clientId: 1 }`.
- **Contact Privacy**: `email`, `githubUrl`, `linkedinUrl`, and `portfolioUrl` are stripped from discovery deck and unmatched public profiles, unlocking only for self, admin, or active non-blocked matches.
- **Socket.io Security**: Every socket connection authenticates via JWT (`teamup_token` cookie or `handshake.auth.token`), and every `chat:join`, `chat:message`, `chat:typing`, `chat:read` event verifies match membership, `ACTIVE` status, and absence of blocks.

## 6. P0 Acceptance Checklist (30 Criteria)
- [x] 1. User registers
- [x] 2. User logs in
- [x] 3. User creates a profile
- [x] 4. User adds skills, levels, roles, interests, and availability
- [x] 5. User joins a hackathon
- [x] 6. User selects required teammate roles
- [x] 7. Backend finds eligible candidates (pre-filtered in MongoDB)
- [x] 8. Backend calculates compatibility scores
- [x] 9. UI displays ranked candidates
- [x] 10. UI explains recommendation reasons
- [x] 11. User can LIKE and PASS
- [x] 12. Swipe actions are saved in MongoDB
- [x] 13. Mutual LIKE creates exactly one match (even concurrently)
- [x] 14. Both users receive real-time notifications
- [x] 15. Matched users exchange real-time messages
- [x] 16. Messages persist after browser refresh
- [x] 17. Typing indicators work
- [x] 18. Read receipts work
- [x] 19. User creates a team
- [x] 20. Captain invites a matched user
- [x] 21. Invitee accepts or declines
- [x] 22. Team size cannot exceed maxSize (even concurrently)
- [x] 23. Users can leave teams
- [x] 24. Captain can transfer leadership
- [x] 25. Users can report other users
- [x] 26. Users can block other users
- [x] 27. Blocked users disappear from recommendations & matches/chat close
- [x] 28. Unmatched users cannot access contact links
- [x] 29. Protected endpoints reject unauthorised access
- [x] 30. Application works after restarting both servers
