import { connectDB, disconnectDB, maskMongoUri } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { seedDummyData } from '../src/services/seed.service.js';

async function runSeed() {
  await connectDB(env.dummyMongoUri);
  console.log('[Seed] Connected to dummy MongoDB:', maskMongoUri(env.dummyMongoUri));

  const summary = await seedDummyData({ reset: true });
  console.log(`[Seed] Complete:
  - Skills: ${summary.skills}
  - Builders: ${summary.builders}
  - Organisers: 2 (1 Approved, 1 Pending)
  - Admin: 1
  - Events: ${summary.events}
  - Matches: ${summary.matches}
  - Teams: ${summary.teams}
  - Reports: ${summary.reports}
  - Aman <-> Sara compatibility check: ${summary.amanSaraScore}%`);

  await disconnectDB();
}

runSeed().catch(async (err) => {
  console.error('[Seed] Failed:', err);
  await disconnectDB();
  process.exit(1);
});
