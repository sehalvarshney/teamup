# TeamUp Compatibility & Matching Algorithm (`MATCHING.md`)

## 1. Philosophy: Complementary Roles Over Raw Similarity
Most naive matching platforms rank candidates by overlapping skills alone, which pairs two Frontend developers who still lack a Backend or Designer. TeamUp reverses that bias by giving **role complementarity** the single highest weight (`40%`), while factoring in shared hackathon interests, overlapping availability windows, balanced experience, and campus/city proximity.

---

## 2. Compatibility Formula
Every candidate pair $(A, B)$ is scored on a normalized `0–100` scale:

$$\text{Score}(A, B) = 40C + 20I + 20A + 10E + 10P$$

All five sub-scores $C, I, A, E, P \in [0, 1]$, and the final `totalScore` is rounded to the nearest integer in `[0, 100]`.

### Component Definitions

1. **Complementarity ($C$, weight 40)**
   Measures how well $B$'s roles cover $A$'s needed roles and vice versa:
   $$\text{covered}(\text{needs}, \text{roles}) = \frac{|\text{needs} \cap \text{roles}|}{|\text{needs}|}$$
   (Returns `0` if $|\text{needs}| = 0$.)
   $$C = \frac{\text{covered}(A.\text{needs}, B.\text{roles}) + \text{covered}(B.\text{needs}, A.\text{roles})}{2}$$

2. **Interests Similarity ($I$, weight 20)**
   Jaccard similarity over hackathon domain interests:
   $$I = \frac{|A.\text{interests} \cap B.\text{interests}|}{|A.\text{interests} \cup B.\text{interests}|}$$

3. **Availability Compatibility ($A$, weight 20)**
   Jaccard similarity over availability slots (e.g., `evenings`, `weekends`):
   $$A = \frac{|A.\text{availability} \cap B.\text{availability}|}{|A.\text{availability} \cup B.\text{availability}|}$$

4. **Experience Balance ($E$, weight 10)**
   Experience levels range from `1` (Beginner) to `4` (Veteran):
   $$E = 1 - \frac{|A.\text{experienceLevel} - B.\text{experienceLevel}|}{4}$$

5. **Proximity ($P$, weight 10)**
   - Same college (case-insensitive) $= 1.0$
   - Same city (if different college) $= 0.6$
   - Remote / different city $= 0.3$

---

## 3. Worked Examples

### Example 1: Aman & Sara (Complementary Campus Match)
- **Aman**: Roles `['FRONTEND']`, Needs `['BACKEND', 'DESIGN']`, Interests `['AI', 'EdTech']`, Availability `['evenings', 'weekends']`, Experience `2`, College `GLA University`.
- **Sara**: Roles `['BACKEND']`, Needs `['FRONTEND']`, Interests `['AI', 'HealthTech']`, Availability `['evenings']`, Experience `3`, College `GLA University`.

Calculations:
- $\text{covered}(\text{Aman.needs}, \text{Sara.roles}) = |\{\text{BACKEND}\}| / 2 = 0.5$
- $\text{covered}(\text{Sara.needs}, \text{Aman.roles}) = |\{\text{FRONTEND}\}| / 1 = 1.0$
- $C = (0.5 + 1.0) / 2 = 0.75 \implies 40 \times 0.75 = \mathbf{30.0}$
- $I = |\{\text{AI}\}| / |\{\text{AI, EdTech, HealthTech}\}| = 1/3 \approx 0.333 \implies 20 \times 0.333 = \mathbf{6.67}$
- $A = |\{\text{evenings}\}| / |\{\text{evenings, weekends}\}| = 1/2 = 0.5 \implies 20 \times 0.5 = \mathbf{10.0}$
- $E = 1 - |2 - 3| / 4 = 0.75 \implies 10 \times 0.75 = \mathbf{7.5}$
- $P = 1.0$ (same college: GLA University) $\implies 10 \times 1.0 = \mathbf{10.0}$

**Total Score**: $30.0 + 6.67 + 10.0 + 7.5 + 10.0 = 64.17 \approx \mathbf{64}$

**Reasons Generated**:
- Covers your BACKEND requirement
- You cover their FRONTEND requirement
- Both interested in AI
- Your availability overlaps (evenings)
- Same campus: GLA University

---

### Example 2: Priya & Kabir (High-Complementarity Remote Match)
- **Priya**: Roles `['ML', 'BACKEND']`, Needs `['FRONTEND', 'DESIGN']`, Interests `['AI', 'HealthTech']`, Availability `['weekends', 'late-nights']`, Experience `3`, College `IIT Delhi`, City `Delhi`.
- **Kabir**: Roles `['FRONTEND', 'DESIGN']`, Needs `['ML', 'BACKEND']`, Interests `['AI', 'HealthTech']`, Availability `['weekends', 'late-nights']`, Experience `3`, College `BITS Pilani`, City `Pilani`.

Calculations:
- $\text{covered}(\text{Priya.needs}, \text{Kabir.roles}) = 2/2 = 1.0$
- $\text{covered}(\text{Kabir.needs}, \text{Priya.roles}) = 2/2 = 1.0$
- $C = 1.0 \implies 40.0$
- $I = 2/2 = 1.0 \implies 20.0$
- $A = 2/2 = 1.0 \implies 20.0$
- $E = 1 - |3-3|/4 = 1.0 \implies 10.0$
- $P = 0.3$ (remote) $\implies 3.0$

**Total Score**: $40 + 20 + 20 + 10 + 3 = \mathbf{93}$

---

### Example 3: Why Duplicate Roles Rank Lower (Rohan vs. Dev)
- **Rohan**: Roles `['FRONTEND']`, Needs `['ML']`, Interests `['AI', 'EdTech']`, Availability `['evenings']`, Experience `2`, College `GLA University`.
- **Dev**: Roles `['FRONTEND']`, Needs `['BACKEND']`, Interests `['AI', 'EdTech']`, Availability `['evenings']`, Experience `2`, College `GLA University`.

Even though Rohan and Dev share identical interests, availability, experience, and college:
- $\text{covered}(\text{Rohan.needs}, \text{Dev.roles}) = 0 / 1 = 0$
- $\text{covered}(\text{Dev.needs}, \text{Rohan.roles}) = 0 / 1 = 0$
- $C = 0 \implies 0.0$
- $I = 1.0 \implies 20.0$
- $A = 1.0 \implies 20.0$
- $E = 1.0 \implies 10.0$
- $P = 1.0 \implies 10.0$

**Total Score**: $0 + 20 + 20 + 10 + 10 = \mathbf{60}$ (lower than Aman & Sara despite 100% identical interests, availability, experience, and college—proving complementarity dominates).

---

## 4. Candidate Filtering & Caching Pipeline (`server/src/services/deck.service.js`)
1. Pre-filter eligible participant IDs in MongoDB:
   - Must be joined in the target `Event`
   - Exclude self, previously swiped users (`Swipe`), blocked users in both directions (`Block`), banned users (`User.isBanned`), and members of `FULL` or `LOCKED` teams (`Team`)
2. Fetch up to `500` eligible candidates using a privacy-safe projection (omitting `email`, `githubUrl`, `linkedinUrl`, `portfolioUrl`, `passwordHash`)
3. Score all fetched candidates with `calculateCompatibility`
4. Sort descending by `totalScore`, return top `50` with pagination (`page`, `limit`)
5. Cache ranked deck per `(eventId, userId)` for **10 minutes** and invalidate immediately on profile edits, event requirement changes, swipes, blocks, bans, or team capacity transitions.
