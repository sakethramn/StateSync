import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type Database from 'better-sqlite3';
import { openDatabase } from '../../server/src/db.js';
import { createApp } from '../../server/src/app.js';
import { seedDatabase } from '../../server/src/seed.js';

describe('operation queue, idempotency, replay, and permissions', () => {
  let db: Database.Database;
  let baseUrl: string;
  let closeServer: () => Promise<void>;
  let editorToken = '';
  let viewerToken = '';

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

    const login = async (email: string) => {
      const r = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password: 'demo1234', deviceId: 'test-dev' }),
      });
      const data = (await r.json()) as { token: string };
      return data.token;
    };

    editorToken = await login('editor@statesync.dev');
    viewerToken = await login('viewer@statesync.dev');
  });

  afterAll(async () => {
    await closeServer();
    db.close();
  });

  it('deduplicates operations with the same idempotencyKey and replays in order', async () => {
    const op1 = {
      opId: 'op-1',
      docId: 'dash-q4-exec',
      userId: 'user-editor',
      deviceId: 'laptop-a',
      deviceLabel: 'Laptop A',
      lamport: 2,
      baseLamport: 0,
      fieldPath: 'draft.title',
      value: 'Title V1',
      idempotencyKey: 'idem-op-1',
      timestamp: 1000,
    };
    const op2 = {
      opId: 'op-2',
      docId: 'dash-q4-exec',
      userId: 'user-editor',
      deviceId: 'laptop-a',
      deviceLabel: 'Laptop A',
      lamport: 3,
      baseLamport: 2,
      fieldPath: 'draft.description',
      value: 'Desc V1',
      idempotencyKey: 'idem-op-2',
      timestamp: 2000,
    };

    // Push op1 twice (simulating retry after network blip)
    const r1 = await fetch(`${baseUrl}/api/sync/ops`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${editorToken}`,
      },
      body: JSON.stringify({ ops: [op1] }),
    });
    expect(r1.status).toBe(200);

    const r1Dup = await fetch(`${baseUrl}/api/sync/ops`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${editorToken}`,
      },
      body: JSON.stringify({ ops: [op1, op2] }),
    });
    expect(r1Dup.status).toBe(200);
    const body = (await r1Dup.json()) as { ackedOpIds: string[]; latestSeq: number };
    expect(body.ackedOpIds).toEqual(['op-1', 'op-2']);

    // Replay from seq 0: should contain op-1 and op-2 once each, in order
    const replayRes = await fetch(`${baseUrl}/api/sync/ops?docId=dash-q4-exec&sinceSeq=0`, {
      headers: { Authorization: `Bearer ${editorToken}` },
    });
    const replay = (await replayRes.json()) as { ops: Array<{ opId: string; seq: number }> };
    expect(replay.ops.map((o) => o.opId)).toEqual(['op-1', 'op-2']);
    expect(replay.ops[0]!.seq).toBeLessThan(replay.ops[1]!.seq);
  });

  it('rejects draft mutations from viewer role with 403', async () => {
    const op = {
      opId: 'op-viewer-1',
      docId: 'dash-q4-exec',
      userId: 'user-viewer',
      deviceId: 'viewer-dev',
      deviceLabel: 'Viewer',
      lamport: 2,
      baseLamport: 0,
      fieldPath: 'draft.title',
      value: 'Unauthorized Edit',
      idempotencyKey: 'idem-viewer-1',
      timestamp: 3000,
    };

    const res = await fetch(`${baseUrl}/api/sync/ops`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${viewerToken}`,
      },
      body: JSON.stringify({ ops: [op] }),
    });
    expect(res.status).toBe(403);
  });
});
