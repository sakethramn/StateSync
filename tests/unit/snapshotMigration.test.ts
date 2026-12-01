import { describe, expect, it } from 'vitest';
import {
  CURRENT_SCHEMA_VERSION,
  createInitialSessionState,
  isSnapshotStale,
  migrateSessionState,
} from '@statesync/shared';

describe('snapshot migration & staleness', () => {
  it('migrates a v1 snapshot to the current schema version safely', () => {
    const v1Raw = {
      schemaVersion: 1,
      userId: 'user-editor',
      docId: 'dash-q4-exec',
      ui: { scrollY: 240, activeTab: 'temp' },
      workflow: { currentStep: 3 },
      draft: {
        dashboardId: 'dash-q4-exec',
        title: 'Legacy Board',
        description: '',
        dataSourceId: 'sales-q4',
        widgets: [],
        publishedVersion: 0,
        status: 'draft',
        lastPublishedAt: null,
      },
    };

    const res = migrateSessionState(v1Raw);
    expect(res.corrupted).toBe(false);
    expect(res.migrated).toBe(true);
    expect(res.state?.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(res.state?.ui.scrollY).toBe(240);
    expect(res.state?.ui.activeTab).toBe('temp');
    expect(res.state?.workflow.currentStep).toBe(3);
    expect(res.state?.meta.fieldVersions).toEqual({});
  });

  it('recovers safely from corrupted or incompatible snapshots', () => {
    const badObj = migrateSessionState('not-an-object');
    expect(badObj.corrupted).toBe(true);
    expect(badObj.state).toBeNull();

    const futureVer = migrateSessionState({ schemaVersion: 999, userId: 'u', docId: 'd' });
    expect(futureVer.corrupted).toBe(true);
    expect(futureVer.state).toBeNull();

    const missingDraft = migrateSessionState({ schemaVersion: 2, userId: 'u', docId: 'd' });
    expect(missingDraft.corrupted).toBe(true);
    expect(missingDraft.state).toBeNull();
  });

  it('detects stale snapshots past configurable threshold', () => {
    const state = createInitialSessionState({
      userId: 'user-editor',
      docId: 'dash-1',
      role: 'editor',
      deviceId: 'dev-1',
      deviceLabel: 'Laptop',
      draft: {
        dashboardId: 'dash-1',
        title: 'Test',
        description: '',
        dataSourceId: null,
        widgets: [],
        publishedVersion: 0,
        status: 'draft',
        lastPublishedAt: null,
      },
    });

    const now = 1_700_000_000_000;
    state.meta.lastActiveAt = now - 5 * 60 * 60 * 1000; // 5h ago
    expect(isSnapshotStale(state, 24, now)).toBe(false);

    state.meta.lastActiveAt = now - 30 * 60 * 60 * 1000; // 30h ago
    expect(isSnapshotStale(state, 24, now)).toBe(true);
  });
});
