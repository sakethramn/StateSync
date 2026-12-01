import Dexie, { type Table } from 'dexie';
import {
  migrateSessionState,
  type ConflictItem,
  type SessionState,
  type SnapshotMigrationResult,
  type SyncOperation,
} from '@statesync/shared';

export interface StoredSnapshotRow {
  id: string; // `${userId}:${docId}`
  userId: string;
  docId: string;
  rawJson: string;
  updatedAt: number;
}

export interface QueuedOperationRow extends SyncOperation {
  status: 'pending' | 'acked' | 'failed';
  error?: string;
}

class StateSyncLocalDB extends Dexie {
  snapshots!: Table<StoredSnapshotRow, string>;
  opQueue!: Table<QueuedOperationRow, string>;
  conflicts!: Table<ConflictItem, string>;

  constructor() {
    super('statesync_web_db');
    this.version(1).stores({
      snapshots: 'id, userId, docId, updatedAt',
    });
    this.version(2).stores({
      snapshots: 'id, userId, docId, updatedAt',
      opQueue: 'opId, userId, docId, status, lamport',
      conflicts: 'conflictId, docId, resolved, detectedAt',
    });
  }
}

export const localDb = new StateSyncLocalDB();

const CRASH_MIRROR_PREFIX = 'statesync_crash_mirror_';

export function snapshotKey(userId: string, docId: string): string {
  return `${userId}:${docId}`;
}

export function writeCrashMirrorSync(state: SessionState): void {
  try {
    localStorage.setItem(
      `${CRASH_MIRROR_PREFIX}${state.userId}`,
      JSON.stringify(state),
    );
  } catch {
    // Ignore storage quota issues
  }
}

export function readCrashMirrorSync(userId: string): SnapshotMigrationResult | null {
  try {
    const raw = localStorage.getItem(`${CRASH_MIRROR_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return migrateSessionState(parsed);
  } catch {
    return {
      state: null,
      migrated: false,
      corrupted: true,
      warning: 'Corrupted crash-recovery mirror detected; ignored safely.',
    };
  }
}

export function clearCrashMirrorSync(userId: string): void {
  try {
    localStorage.removeItem(`${CRASH_MIRROR_PREFIX}${userId}`);
  } catch {
    // Ignore
  }
}

export async function saveLocalSnapshot(state: SessionState): Promise<void> {
  const row: StoredSnapshotRow = {
    id: snapshotKey(state.userId, state.docId),
    userId: state.userId,
    docId: state.docId,
    rawJson: JSON.stringify(state),
    updatedAt: state.meta.lastActiveAt,
  };
  await localDb.snapshots.put(row);
  writeCrashMirrorSync(state);
}

export async function loadLatestLocalSnapshot(
  userId: string,
): Promise<SnapshotMigrationResult | null> {
  const rows = await localDb.snapshots.where('userId').equals(userId).toArray();
  rows.sort((a, b) => b.updatedAt - a.updatedAt);

  const mirror = readCrashMirrorSync(userId);
  const topRow = rows[0];

  if (!topRow && !mirror) return null;

  let idbResult: SnapshotMigrationResult | null = null;
  if (topRow) {
    try {
      const parsed: unknown = JSON.parse(topRow.rawJson);
      idbResult = migrateSessionState(parsed);
    } catch {
      idbResult = {
        state: null,
        migrated: false,
        corrupted: true,
        warning: 'Corrupted IndexedDB snapshot JSON detected; falling back safely.',
      };
    }
  }

  if (mirror?.state && idbResult?.state) {
    return mirror.state.meta.lastActiveAt > idbResult.state.meta.lastActiveAt
      ? mirror
      : idbResult;
  }
  if (idbResult?.state) return idbResult;
  if (mirror?.state) return mirror;
  return idbResult ?? mirror;
}

export async function deleteLocalSnapshot(userId: string, docId: string): Promise<void> {
  await localDb.snapshots.delete(snapshotKey(userId, docId));
  clearCrashMirrorSync(userId);
}

export async function enqueueLocalOp(op: SyncOperation): Promise<void> {
  await localDb.opQueue.put({ ...op, status: 'pending' });
}

export async function getPendingLocalOps(userId: string): Promise<QueuedOperationRow[]> {
  const rows = await localDb.opQueue
    .where('userId')
    .equals(userId)
    .filter((r) => r.status === 'pending')
    .toArray();
  return rows.sort((a, b) => a.lamport - b.lamport || a.timestamp - b.timestamp);
}

export async function markLocalOpsAcked(opIds: string[]): Promise<void> {
  if (opIds.length === 0) return;
  await localDb.opQueue.where('opId').anyOf(opIds).modify({ status: 'acked' });
}

export async function markLocalOpsFailed(opIds: string[], error: string): Promise<void> {
  if (opIds.length === 0) return;
  await localDb.opQueue.where('opId').anyOf(opIds).modify({ status: 'failed', error });
}

export async function listRecentLocalOps(userId: string, limit = 25): Promise<QueuedOperationRow[]> {
  const rows = await localDb.opQueue.where('userId').equals(userId).toArray();
  return rows.sort((a, b) => b.timestamp - a.timestamp).slice(0, limit);
}

export async function corruptLocalSnapshotForDemo(
  userId: string,
  docId: string,
): Promise<void> {
  await localDb.snapshots.put({
    id: snapshotKey(userId, docId),
    userId,
    docId,
    rawJson: '{"schemaVersion": 999, "corrupted": true',
    updatedAt: Date.now() + 1000,
  });
  localStorage.setItem(`${CRASH_MIRROR_PREFIX}${userId}`, '{bad json');
}
