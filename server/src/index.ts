import { createApp } from './app.js';
import { config } from './config.js';
import { openDatabase } from './db.js';
import { seedDatabase } from './seed.js';

const db = openDatabase();
// Ensure demo accounts & starter dashboards exist on clean startup
const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
if (userCount.count === 0) {
  seedDatabase(db);
  console.log('Initialized empty database with seeded demo users and dashboards.');
}

const { server } = createApp(db);

server.listen(config.port, () => {
  console.log(`StateSync Web server listening on http://localhost:${config.port}`);
});
