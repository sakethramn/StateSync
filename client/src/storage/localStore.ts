import Dexie, { type Table } from 'dexie';
import {
  migrateSessionState,
  type SessionState,
  type SnapshotMigrationResult,
} from '@statesync/shared';

export interface StoredSnapshotRow {
  id: string; // `${userId}:${docId}`
  userId: string;
  docId: string;
  rawJson: string;
  updatedAt: number;
}

class StateSyncLocalDB extends Dexie {
  snapshots!: Table<StoredSnapshotRow, string>;

  constructor() {
    super('statesync_web_db');
    this.version(1).stores({
      snapshots: 'id, userId, docId, updatedAt',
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

  // Pick whichever valid snapshot is newer (crash mirror vs IndexedDB)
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
