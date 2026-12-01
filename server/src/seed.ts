import { createDefaultWidget, type Role, type WidgetConfig } from '@statesync/shared';
import type Database from 'better-sqlite3';
import { hashPassword } from './auth.js';
import { openDatabase } from './db.js';

export interface SeedUserSpec {
  id: string;
  email: string;
  name: string;
  role: Role;
  password: string;
}

export const DEMO_USERS: SeedUserSpec[] = [
  {
    id: 'user-editor',
    email: 'editor@statesync.dev',
    name: 'Maya Lin (Editor)',
    role: 'editor',
    password: 'demo1234',
  },
  {
    id: 'user-viewer',
    email: 'viewer@statesync.dev',
    name: 'Jordan Patel (Viewer)',
    role: 'viewer',
    password: 'demo1234',
  },
  {
    id: 'user-admin',
    email: 'admin@statesync.dev',
    name: 'Elena Rostova (Admin)',
    role: 'admin',
    password: 'demo1234',
  },
];

export function seedDatabase(db: Database.Database): void {
  const now = Date.now();
  const upsertUser = db.prepare(`
    INSERT INTO users (id, email, name, password_hash, role, created_at)
    VALUES (@id, @email, @name, @password_hash, @role, @created_at)
    ON CONFLICT(id) DO UPDATE SET
      email = excluded.email,
      name = excluded.name,
      role = excluded.role
  `);

  for (const user of DEMO_USERS) {
    upsertUser.run({
      id: user.id,
      email: user.email,
      name: user.name,
      password_hash: hashPassword(user.password),
      role: user.role,
      created_at: now,
    });
  }

  const starterWidgets: WidgetConfig[] = [
    createDefaultWidget('kpi', 'sales-q4', 1),
    createDefaultWidget('chart', 'sales-q4', 2),
    createDefaultWidget('calculator', 'sales-q4', 3),
  ];

  const opsWidgets: WidgetConfig[] = [
    createDefaultWidget('kpi', 'ops-support', 1),
    createDefaultWidget('table', 'ops-support', 2),
  ];

  const insertDashboard = db.prepare(`
    INSERT INTO dashboards (
      id, owner_id, title, description, data_source_id, widgets_json,
      published_version, status, last_published_at, updated_at
    ) VALUES (
      @id, @owner_id, @title, @description, @data_source_id, @widgets_json,
      @published_version, @status, @last_published_at, @updated_at
    )
    ON CONFLICT(id) DO NOTHING
  `);

  insertDashboard.run({
    id: 'dash-q4-exec',
    owner_id: 'user-editor',
    title: 'Q4 Executive Revenue Board',
    description: 'Regional revenue, deal velocity, and forecast calculator.',
    data_source_id: 'sales-q4',
    widgets_json: JSON.stringify(starterWidgets),
    published_version: 1,
    status: 'published',
    last_published_at: now - 3600_000,
    updated_at: now - 3600_000,
  });

  insertDashboard.run({
    id: 'dash-ops-sla',
    owner_id: 'user-admin',
    title: 'Support SLA Command Center',
    description: 'Live ticket queue throughput and CSAT health.',
    data_source_id: 'ops-support',
    widgets_json: JSON.stringify(opsWidgets),
    published_version: 0,
    status: 'draft',
    last_published_at: null,
    updated_at: now - 1800_000,
  });
}

const isDirectRun =
  process.argv[1] &&
  (process.argv[1].endsWith('seed.ts') || process.argv[1].endsWith('seed.js'));

if (isDirectRun) {
  const db = openDatabase();
  seedDatabase(db);
  console.log('Seeded StateSync database with demo users and dashboards.');
  db.close();
}
