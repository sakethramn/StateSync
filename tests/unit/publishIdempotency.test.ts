import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type Database from 'better-sqlite3';
import { openDatabase } from '../../server/src/db.js';
import { createApp } from '../../server/src/app.js';
import { seedDatabase } from '../../server/src/seed.js';

describe('idempotent multi-stage publish', () => {
  let db: Database.Database;
  let baseUrl: string;
  let closeServer: () => Promise<void>;
  let editorToken = '';

  beforeAll(async () => {
    db = openDatabase(':memory:');
    seedDatabase(db);
    const { server } = createApp(db);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
    closeServer = () => new Promise((resolve) => server.close(() => resolve()));

    const r = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'editor@statesync.dev',
        password: 'demo1234',
        deviceId: 'pub-dev',
      }),
    });
    editorToken = ((await r.json()) as { token: string }).token;
  });

  afterAll(async () => {
    await closeServer();
    db.close();
  });

  it('pauses on interrupt and resumes/retries idempotently without duplicate version bumps', async () => {
    const key = 'pub-idem-test-1';

    // 1. Interrupted publish
    const res1 = await fetch(`${baseUrl}/api/dashboards/dash-q4-exec/publish`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${editorToken}`,
      },
      body: JSON.stringify({ idempotencyKey: key, interruptAfterStage: 'preparing' }),
    });
    expect(res1.status).toBe(202);
    const body1 = (await res1.json()) as { interrupted: boolean; stage: string };
    expect(body1.interrupted).toBe(true);
    expect(body1.stage).toBe('preparing');

    // 2. Resume with same idempotencyKey -> publishes v2
    const res2 = await fetch(`${baseUrl}/api/dashboards/dash-q4-exec/publish`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${editorToken}`,
      },
      body: JSON.stringify({ idempotencyKey: key }),
    });
    expect(res2.status).toBe(200);
    const body2 = (await res2.json()) as {
      dashboard: { publishedVersion: number };
      idempotentReplay: boolean;
    };
    expect(body2.dashboard.publishedVersion).toBe(2);
    expect(body2.idempotentReplay).toBe(false);

    // 3. Duplicate retry with same idempotencyKey -> returns v2 without bumping to v3
    const res3 = await fetch(`${baseUrl}/api/dashboards/dash-q4-exec/publish`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${editorToken}`,
      },
      body: JSON.stringify({ idempotencyKey: key }),
    });
    expect(res3.status).toBe(200);
    const body3 = (await res3.json()) as {
      dashboard: { publishedVersion: number };
      idempotentReplay: boolean;
    };
    expect(body3.dashboard.publishedVersion).toBe(2);
    expect(body3.idempotentReplay).toBe(true);
  });
});
