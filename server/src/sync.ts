import type http from 'node:http';
import type { Express, RequestHandler } from 'express';
import type Database from 'better-sqlite3';
import { WebSocket, WebSocketServer } from 'ws';
import {
  ROLE_CAPABILITIES,
  hasCapability,
  isDraftMutationPath,
  type SessionState,
  type StoredServerOperation,
  type SyncOperation,
  type UserProfile,
} from '@statesync/shared';
import { getUserFromToken, type AuthenticatedRequest } from './auth.js';

interface OperationRow {
  seq: number;
  op_id: string;
  idempotency_key: string;
  user_id: string;
  doc_id: string;
  device_id: string;
  device_label: string;
  lamport: number;
  base_lamport: number;
  field_path: string;
  value_json: string;
  timestamp: number;
}

function mapOperationRow(row: OperationRow): StoredServerOperation {
  return {
    seq: row.seq,
    opId: row.op_id,
    idempotencyKey: row.idempotency_key,
    userId: row.user_id,
    docId: row.doc_id,
    deviceId: row.device_id,
    deviceLabel: row.device_label,
    lamport: row.lamport,
    baseLamport: row.base_lamport,
    fieldPath: row.field_path,
    value: JSON.parse(row.value_json) as unknown,
    timestamp: row.timestamp,
  };
}

interface ClientSocketMeta {
  ws: WebSocket;
  userId: string;
  deviceId: string;
}

export function attachSyncSystem(
  app: Express,
  server: http.Server,
  db: Database.Database,
  authenticate: RequestHandler,
): void {
  const clientsByUser = new Map<string, Set<ClientSocketMeta>>();

  const addClient = (meta: ClientSocketMeta) => {
    let set = clientsByUser.get(meta.userId);
    if (!set) {
      set = new Set();
      clientsByUser.set(meta.userId, set);
    }
    set.add(meta);
  };

  const removeClient = (meta: ClientSocketMeta) => {
    const set = clientsByUser.get(meta.userId);
    if (!set) return;
    set.delete(meta);
    if (set.size === 0) clientsByUser.delete(meta.userId);
  };

  const broadcastOps = (userId: string, ops: StoredServerOperation[], sourceDeviceId: string) => {
    if (ops.length === 0) return;
    const set = clientsByUser.get(userId);
    if (!set) return;
    const payload = JSON.stringify({ type: 'sync:op_broadcast', ops });
    for (const client of set) {
      if (client.deviceId !== sourceDeviceId && client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(payload);
      }
    }
  };

  const persistSnapshot = (user: UserProfile, incoming: SessionState) => {
    const previousRole = incoming.permissions?.role;
    const downgradedFrom =
      previousRole && previousRole !== user.role && !hasCapability(user.role, 'dashboard:edit')
        ? previousRole
        : incoming.permissions?.downgradedFrom;

    const normalized: SessionState = {
      ...incoming,
      userId: user.id,
      permissions: {
        role: user.role,
        capabilities: [...ROLE_CAPABILITIES[user.role]],
        downgradedFrom,
        reason: downgradedFrom
          ? `Role changed from ${downgradedFrom} to ${user.role}. Restored in read-only mode.`
          : undefined,
      },
    };

    db.prepare(
      `INSERT INTO session_snapshots (
        user_id, doc_id, device_id, device_label, lamport, snapshot_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, doc_id) DO UPDATE SET
        device_id = excluded.device_id,
        device_label = excluded.device_label,
        lamport = excluded.lamport,
        snapshot_json = excluded.snapshot_json,
        updated_at = excluded.updated_at`,
    ).run(
      user.id,
      normalized.docId,
      normalized.meta.deviceId,
      normalized.meta.deviceLabel,
      normalized.meta.lamportClock,
      JSON.stringify(normalized),
      normalized.meta.lastActiveAt || Date.now(),
    );

    return normalized;
  };

  const ingestOperations = (
    user: UserProfile,
    ops: SyncOperation[],
  ): {
    ok: boolean;
    error?: string;
    ackedOpIds: string[];
    insertedOps: StoredServerOperation[];
    latestSeq: number;
  } => {
    for (const op of ops) {
      if (isDraftMutationPath(op.fieldPath) && !hasCapability(user.role, 'dashboard:edit')) {
        return {
          ok: false,
          error: `Permission denied: role "${user.role}" cannot mutate "${op.fieldPath}"`,
          ackedOpIds: [],
          insertedOps: [],
          latestSeq: 0,
        };
      }
    }

    const insertStmt = db.prepare(`
      INSERT OR IGNORE INTO operations (
        op_id, idempotency_key, user_id, doc_id, device_id, device_label,
        lamport, base_lamport, field_path, value_json, timestamp
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const selectByOpId = db.prepare('SELECT * FROM operations WHERE op_id = ?');
    const ackedOpIds: string[] = [];
    const insertedOps: StoredServerOperation[] = [];

    const tx = db.transaction(() => {
      for (const op of ops) {
        const res = insertStmt.run(
          op.opId,
          op.idempotencyKey,
          user.id,
          op.docId,
          op.deviceId,
          op.deviceLabel,
          op.lamport,
          op.baseLamport,
          op.fieldPath,
          JSON.stringify(op.value ?? null),
          op.timestamp,
        );
        ackedOpIds.push(op.opId);
        if (res.changes > 0) {
          const row = selectByOpId.get(op.opId) as OperationRow | undefined;
          if (row) insertedOps.push(mapOperationRow(row));
        }
      }
    });

    tx();

    const maxRow = db
      .prepare('SELECT COALESCE(MAX(seq), 0) as latestSeq FROM operations WHERE user_id = ?')
      .get(user.id) as { latestSeq: number };

    return {
      ok: true,
      ackedOpIds,
      insertedOps,
      latestSeq: maxRow.latestSeq,
    };
  };

  // HTTP Sync Endpoints (fallback + snapshot restore)
  app.post('/api/sync/ops', authenticate, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const { ops } = req.body as { ops?: SyncOperation[] };
    if (!Array.isArray(ops)) {
      res.status(400).json({ error: 'ops array is required' });
      return;
    }

    const result = ingestOperations(user, ops);
    if (!result.ok) {
      res.status(403).json({ error: result.error, role: user.role });
      return;
    }

    if (result.insertedOps.length > 0) {
      const sourceDevice = result.insertedOps[0]!.deviceId;
      broadcastOps(user.id, result.insertedOps, sourceDevice);
    }

    res.json({
      ackedOpIds: result.ackedOpIds,
      latestSeq: result.latestSeq,
    });
  });

  app.get('/api/sync/ops', authenticate, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const docId = typeof req.query.docId === 'string' ? req.query.docId : '';
    const sinceSeq = Number(req.query.sinceSeq ?? 0) || 0;

    const rows = docId
      ? (db
          .prepare(
            `SELECT * FROM operations
             WHERE user_id = ? AND doc_id = ? AND seq > ?
             ORDER BY seq ASC`,
          )
          .all(user.id, docId, sinceSeq) as OperationRow[])
      : (db
          .prepare(
            `SELECT * FROM operations
             WHERE user_id = ? AND seq > ?
             ORDER BY seq ASC`,
          )
          .all(user.id, sinceSeq) as OperationRow[]);

    const maxRow = db
      .prepare('SELECT COALESCE(MAX(seq), 0) as latestSeq FROM operations WHERE user_id = ?')
      .get(user.id) as { latestSeq: number };

    res.json({
      ops: rows.map(mapOperationRow),
      latestSeq: maxRow.latestSeq,
    });
  });

  app.put('/api/sync/snapshot', authenticate, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const { snapshot } = req.body as { snapshot?: SessionState };
    if (!snapshot || !snapshot.docId) {
      res.status(400).json({ error: 'Valid snapshot with docId is required' });
      return;
    }
    const normalized = persistSnapshot(user, snapshot);
    res.json({ snapshot: normalized });
  });

  app.post('/api/sync/snapshot/beacon', (req, res) => {
    const { token, snapshot } = req.body as { token?: string; snapshot?: SessionState };
    if (!token || !snapshot || !snapshot.docId) {
      res.status(400).json({ error: 'token and snapshot required' });
      return;
    }
    const user = getUserFromToken(db, token);
    if (!user) {
      res.status(401).json({ error: 'Invalid session token' });
      return;
    }
    persistSnapshot(user, snapshot);
    res.json({ ok: true });
  });

  app.get('/api/sync/snapshots/latest', authenticate, (req: AuthenticatedRequest, res) => {
    const user = req.user!;
    const row = db
      .prepare(
        `SELECT snapshot_json FROM session_snapshots
         WHERE user_id = ?
         ORDER BY updated_at DESC
         LIMIT 1`,
      )
      .get(user.id) as { snapshot_json: string } | undefined;

    if (!row) {
      res.json({ snapshot: null });
      return;
    }

    const parsed = JSON.parse(row.snapshot_json) as SessionState;
    // Always re-apply authoritative server role/capabilities so permission downgrades
    // immediately reflect on restore even if snapshot was captured before downgrade.
    const previousRole = parsed.permissions?.role;
    const downgradedFrom =
      previousRole && previousRole !== user.role && !hasCapability(user.role, 'dashboard:edit')
        ? previousRole
        : parsed.permissions?.downgradedFrom;

    parsed.permissions = {
      role: user.role,
      capabilities: [...ROLE_CAPABILITIES[user.role]],
      downgradedFrom,
      reason: downgradedFrom
        ? `Your role was changed from "${downgradedFrom}" to "${user.role}". State restored in read-only mode.`
        : undefined,
    };

    res.json({ snapshot: parsed });
  });

  // WebSocket Server
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const token = url.searchParams.get('token') ?? '';
    const deviceId = url.searchParams.get('deviceId') ?? 'unknown-device';

    const user = token ? getUserFromToken(db, token) : null;
    if (!user) {
      ws.close(4001, 'Unauthorized');
      return;
    }

    const meta: ClientSocketMeta = { ws, userId: user.id, deviceId };
    addClient(meta);

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type: string;
          ops?: SyncOperation[];
          snapshot?: SessionState;
          docId?: string;
          sinceSeq?: number;
        };

        // Re-fetch user role live in case an admin downgraded them mid-session
        const freshUser =
          (db
            .prepare('SELECT id, email, name, role FROM users WHERE id = ?')
            .get(user.id) as UserProfile | undefined) ?? user;

        if (msg.type === 'sync:ops' && Array.isArray(msg.ops)) {
          const result = ingestOperations(freshUser, msg.ops);
          if (!result.ok) {
            ws.send(
              JSON.stringify({
                type: 'sync:error',
                code: 'PERMISSION_DENIED',
                message: result.error,
              }),
            );
            return;
          }
          ws.send(
            JSON.stringify({
              type: 'sync:ack',
              opIds: result.ackedOpIds,
              latestSeq: result.latestSeq,
            }),
          );
          if (result.insertedOps.length > 0) {
            broadcastOps(freshUser.id, result.insertedOps, deviceId);
          }
        } else if (msg.type === 'sync:snapshot' && msg.snapshot) {
          persistSnapshot(freshUser, msg.snapshot);
        } else if (msg.type === 'sync:replay_request') {
          const sinceSeq = Number(msg.sinceSeq ?? 0) || 0;
          const rows = msg.docId
            ? (db
                .prepare(
                  `SELECT * FROM operations
                   WHERE user_id = ? AND doc_id = ? AND seq > ?
                   ORDER BY seq ASC`,
                )
                .all(freshUser.id, msg.docId, sinceSeq) as OperationRow[])
            : (db
                .prepare(
                  `SELECT * FROM operations
                   WHERE user_id = ? AND seq > ?
                   ORDER BY seq ASC`,
                )
                .all(freshUser.id, sinceSeq) as OperationRow[]);
          const maxRow = db
            .prepare('SELECT COALESCE(MAX(seq), 0) as latestSeq FROM operations WHERE user_id = ?')
            .get(freshUser.id) as { latestSeq: number };
          ws.send(
            JSON.stringify({
              type: 'sync:replay_response',
              ops: rows.map(mapOperationRow),
              latestSeq: maxRow.latestSeq,
            }),
          );
        }
      } catch {
        ws.send(
          JSON.stringify({
            type: 'sync:error',
            code: 'BAD_MESSAGE',
            message: 'Malformed WebSocket payload',
          }),
        );
      }
    });

    ws.on('close', () => {
      removeClient(meta);
    });
  });
}
