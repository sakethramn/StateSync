import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..');

dotenv.config({ path: path.join(repoRoot, '.env') });

export const config = {
  port: Number(process.env.PORT ?? 3001),
  clientUrl: process.env.CLIENT_URL ?? 'http://localhost:5173',
  dbPath: process.env.DB_PATH
    ? path.resolve(repoRoot, process.env.DB_PATH)
    : path.join(repoRoot, 'server', 'data', 'statesync.db'),
  sessionTtlHours: Number(process.env.SESSION_TTL_HOURS ?? 72),
  staleThresholdHours: Number(process.env.STALE_THRESHOLD_HOURS ?? 24),
};
