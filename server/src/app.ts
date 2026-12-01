import http from 'node:http';
import express, { type Express } from 'express';
import cors from 'cors';
import type Database from 'better-sqlite3';
import type { DashboardRecord, Role, UserProfile, WidgetConfig } from '@statesync/shared';
import {
  createAuthMiddleware,
  createSession,
  requireCapability,
  verifyPassword,
  type AuthenticatedRequest,
} from './auth.js';
import { config } from './config.js';
import { attachSyncSystem } from './sync.js';

interface DashboardRow {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  data_source_id: string | null;
  widgets_json: string;
  published_version: number;
  status: 'draft' | 'publishing' | 'published';
  last_published_at: number | null;
  updated_at: number;
}

function mapDashboardRow(row: DashboardRow): DashboardRecord {
  return {
    id: row.id,
    ownerId: row.owner_id,
    title: row.title,
    description: row.description,
    dataSourceId: row.data_source_id,
    widgets: JSON.parse(row.widgets_json) as WidgetConfig[],
    publishedVersion: row.published_version,
    status: row.status,
    lastPublishedAt: row.last_published_at,
    updatedAt: row.updated_at,
  };
}

export function createApp(db: Database.Database): { app: Express; server: http.Server } {
  const app = express();
  const server = http.createServer(app);
  const authenticate = createAuthMiddleware(db);

  app.use(
    cors({
      origin: [config.clientUrl, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: Date.now() });
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password, deviceId } = req.body as {
      email?: string;
      password?: string;
      deviceId?: string;
    };
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }
    const row = db
      .prepare('SELECT id, email, name, password_hash, role FROM users WHERE lower(email) = lower(?)')
      .get(email.trim()) as
      | { id: string; email: string; name: string; password_hash: string; role: Role }
      | undefined;

    if (!row || !verifyPassword(password, row.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }

    const token = createSession(db, row.id, deviceId ?? 'unknown-device');
    const user: UserProfile = {
      id: row.id,
      email: row.email,
      name: row.name,
      role: row.role,
    };
    res.json({ token, user });
  });

  app.post('/api/auth/logout', authenticate, (req: AuthenticatedRequest, res) => {
    if (req.sessionTokenHash) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(req.sessionTokenHash);
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', authenticate, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.user });
  });

  app.get('/api/users', authenticate, (_req, res) => {
    const rows = db
      .prepare('SELECT id, email, name, role FROM users ORDER BY created_at ASC')
      .all() as UserProfile[];
    res.json({ users: rows });
  });

  app.patch(
    '/api/users/:id/role',
    authenticate,
    requireCapability('users:manage_roles'),
    (req: AuthenticatedRequest, res) => {
      const { role } = req.body as { role?: Role };
      if (!role || !['viewer', 'editor', 'admin'].includes(role)) {
        res.status(400).json({ error: 'Role must be viewer, editor, or admin' });
        return;
      }
      const result = db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, req.params.id);
      if (result.changes === 0) {
        res.status(404).json({ error: 'User not found' });
        return;
      }
      const updated = db
        .prepare('SELECT id, email, name, role FROM users WHERE id = ?')
        .get(req.params.id) as UserProfile;
      res.json({ user: updated });
    },
  );

  // Demo helper endpoint so a presenter can simulate an admin downgrading/restoring
  // the currently logged-in demo user's role from the Developer Panel.
  app.post('/api/demo/set-role', authenticate, (req: AuthenticatedRequest, res) => {
    const { role } = req.body as { role?: Role };
    if (!role || !['viewer', 'editor', 'admin'].includes(role)) {
      res.status(400).json({ error: 'Role must be viewer, editor, or admin' });
      return;
    }
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, req.user.id);
    const updated = db
      .prepare('SELECT id, email, name, role FROM users WHERE id = ?')
      .get(req.user.id) as UserProfile;
    res.json({ user: updated });
  });

  app.get('/api/dashboards', authenticate, (_req, res) => {
    const rows = db
      .prepare('SELECT * FROM dashboards ORDER BY updated_at DESC')
      .all() as DashboardRow[];
    res.json({ dashboards: rows.map(mapDashboardRow) });
  });

  app.get('/api/dashboards/:id', authenticate, (req, res) => {
    const row = db
      .prepare('SELECT * FROM dashboards WHERE id = ?')
      .get(req.params.id) as DashboardRow | undefined;
    if (!row) {
      res.status(404).json({ error: 'Dashboard not found' });
      return;
    }
    res.json({ dashboard: mapDashboardRow(row) });
  });

  app.post(
    '/api/dashboards',
    authenticate,
    requireCapability('dashboard:edit'),
    (req: AuthenticatedRequest, res) => {
      const { id, title, description, dataSourceId, widgets } = req.body as {
        id?: string;
        title?: string;
        description?: string;
        dataSourceId?: string | null;
        widgets?: WidgetConfig[];
      };
      const dashId = id?.trim() || `dash-${Date.now().toString(36)}`;
      const now = Date.now();
      db.prepare(
        `INSERT INTO dashboards (
          id, owner_id, title, description, data_source_id, widgets_json,
          published_version, status, last_published_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 0, 'draft', NULL, ?)`,
      ).run(
        dashId,
        req.user!.id,
        title?.trim() || 'Untitled Dashboard',
        description ?? '',
        dataSourceId ?? null,
        JSON.stringify(widgets ?? []),
        now,
      );
      const created = db.prepare('SELECT * FROM dashboards WHERE id = ?').get(dashId) as DashboardRow;
      res.status(201).json({ dashboard: mapDashboardRow(created) });
    },
  );

  app.put(
    '/api/dashboards/:id',
    authenticate,
    requireCapability('dashboard:edit'),
    (req, res) => {
      const existing = db
        .prepare('SELECT * FROM dashboards WHERE id = ?')
        .get(req.params.id) as DashboardRow | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Dashboard not found' });
        return;
      }
      const { title, description, dataSourceId, widgets } = req.body as {
        title?: string;
        description?: string;
        dataSourceId?: string | null;
        widgets?: WidgetConfig[];
      };
      const now = Date.now();
      db.prepare(
        `UPDATE dashboards
         SET title = ?, description = ?, data_source_id = ?, widgets_json = ?, updated_at = ?
         WHERE id = ?`,
      ).run(
        title ?? existing.title,
        description ?? existing.description,
        dataSourceId !== undefined ? dataSourceId : existing.data_source_id,
        widgets ? JSON.stringify(widgets) : existing.widgets_json,
        now,
        req.params.id,
      );
      const updated = db
        .prepare('SELECT * FROM dashboards WHERE id = ?')
        .get(req.params.id) as DashboardRow;
      res.json({ dashboard: mapDashboardRow(updated) });
    },
  );

  app.post(
    '/api/dashboards/:id/publish',
    authenticate,
    requireCapability('dashboard:publish'),
    (req: AuthenticatedRequest, res) => {
      const existing = db
        .prepare('SELECT * FROM dashboards WHERE id = ?')
        .get(req.params.id) as DashboardRow | undefined;
      if (!existing) {
        res.status(404).json({ error: 'Dashboard not found' });
        return;
      }

      const { idempotencyKey, interruptAfterStage } = (req.body ?? {}) as {
        idempotencyKey?: string;
        interruptAfterStage?: 'validating' | 'preparing';
      };

      const key = idempotencyKey?.trim() || `pub-${req.params.id}-${Date.now()}`;
      const now = Date.now();

      const existingRun = db
        .prepare('SELECT * FROM publish_runs WHERE idempotency_key = ?')
        .get(key) as
        | {
            idempotency_key: string;
            stage: string;
            published_version: number | null;
            result_json: string | null;
          }
        | undefined;

      if (existingRun && existingRun.stage === 'completed' && existingRun.result_json) {
        res.json({
          dashboard: JSON.parse(existingRun.result_json) as DashboardRecord,
          stage: 'completed',
          idempotencyKey: key,
          idempotentReplay: true,
        });
        return;
      }

      if (interruptAfterStage === 'validating' || interruptAfterStage === 'preparing') {
        db.prepare(
          `INSERT INTO publish_runs (idempotency_key, dashboard_id, user_id, stage, published_version, result_json, updated_at)
           VALUES (?, ?, ?, ?, NULL, NULL, ?)
           ON CONFLICT(idempotency_key) DO UPDATE SET stage = excluded.stage, updated_at = excluded.updated_at`,
        ).run(key, req.params.id, req.user!.id, interruptAfterStage, now);

        db.prepare(`UPDATE dashboards SET status = 'publishing', updated_at = ? WHERE id = ?`).run(
          now,
          req.params.id,
        );

        res.status(202).json({
          interrupted: true,
          stage: interruptAfterStage,
          idempotencyKey: key,
          message: `Publish interrupted during "${interruptAfterStage}" stage. Safe to resume with the same idempotency key.`,
        });
        return;
      }

      const publishTx = db.transaction(() => {
        const nextVersion = existing.published_version + 1;
        db.prepare(
          `UPDATE dashboards
           SET published_version = ?, status = 'published', last_published_at = ?, updated_at = ?
           WHERE id = ?`,
        ).run(nextVersion, now, now, req.params.id);

        const updatedRow = db
          .prepare('SELECT * FROM dashboards WHERE id = ?')
          .get(req.params.id) as DashboardRow;
        const mapped = mapDashboardRow(updatedRow);

        db.prepare(
          `INSERT INTO publish_runs (idempotency_key, dashboard_id, user_id, stage, published_version, result_json, updated_at)
           VALUES (?, ?, ?, 'completed', ?, ?, ?)
           ON CONFLICT(idempotency_key) DO UPDATE SET
             stage = 'completed',
             published_version = excluded.published_version,
             result_json = excluded.result_json,
             updated_at = excluded.updated_at`,
        ).run(key, req.params.id, req.user!.id, nextVersion, JSON.stringify(mapped), now);

        return mapped;
      });

      const dashboard = publishTx();
      res.json({
        dashboard,
        stage: 'completed',
        idempotencyKey: key,
        idempotentReplay: false,
      });
    },
  );

  attachSyncSystem(app, server, db, authenticate);

  return { app, server };
}
