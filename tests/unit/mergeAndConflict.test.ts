import { describe, expect, it } from 'vitest';
import {
  createInitialSessionState,
  mergeRemoteOperation,
  type SyncOperation,
} from '@statesync/shared';

function makeBaseState() {
  return createInitialSessionState({
    userId: 'user-editor',
    docId: 'dash-q4-exec',
    role: 'editor',
    deviceId: 'laptop-a',
    deviceLabel: 'Laptop A',
    draft: {
      dashboardId: 'dash-q4-exec',
      title: 'Q4 Revenue',
      description: 'Initial description',
      dataSourceId: 'sales-q4',
      widgets: [
        {
          id: 'w-1',
          type: 'kpi',
          title: 'Total Revenue',
          colSpan: 1,
          kpi: { metricField: 'revenue', aggregation: 'sum', prefix: '$', suffix: '', target: 500000 },
        },
        {
          id: 'w-2',
          type: 'calculator',
          title: 'Forecast Calc',
          colSpan: 1,
          calculator: {
            targetField: 'revenue',
            operation: 'forecast',
            multiplier: 1.1,
            adjustmentPct: 5,
            customExpression: '',
          },
        },
      ],
      publishedVersion: 1,
      status: 'draft',
      lastPublishedAt: null,
    },
  });
}

describe('mergeRemoteOperation', () => {
  it('auto-merges non-overlapping field edits from another device', () => {
    const local = makeBaseState();
    local.meta.fieldVersions['draft.title'] = {
      lamport: 2,
      deviceId: 'laptop-a',
      updatedAt: 1000,
    };
    local.draft.title = 'Q4 Revenue (Laptop Edit)';

    const remoteOp: SyncOperation = {
      opId: 'op-tab-1',
      docId: 'dash-q4-exec',
      userId: 'user-editor',
      deviceId: 'tablet-b',
      deviceLabel: 'Tablet B',
      lamport: 3,
      baseLamport: 0,
      fieldPath: 'draft.description',
      value: 'Updated from Tablet B',
      idempotencyKey: 'op-tab-1',
      timestamp: 2000,
    };

    const outcome = mergeRemoteOperation(local, remoteOp);
    expect(outcome.conflict).toBeNull();
    expect(outcome.applied).toBe(true);
    expect(outcome.state.draft.title).toBe('Q4 Revenue (Laptop Edit)');
    expect(outcome.state.draft.description).toBe('Updated from Tablet B');
    expect(outcome.state.meta.lamportClock).toBe(4);
  });

  it('auto-merges edits to different widgets without conflict', () => {
    const local = makeBaseState();
    local.meta.fieldVersions['draft.widget.w-1'] = {
      lamport: 2,
      deviceId: 'laptop-a',
      updatedAt: 1000,
    };

    const remoteWidget2 = { ...local.draft.widgets[1]!, title: 'Tablet Updated Calc' };
    const remoteOp: SyncOperation = {
      opId: 'op-tab-w2',
      docId: 'dash-q4-exec',
      userId: 'user-editor',
      deviceId: 'tablet-b',
      deviceLabel: 'Tablet B',
      lamport: 3,
      baseLamport: 0,
      fieldPath: 'draft.widget.w-2',
      value: remoteWidget2,
      idempotencyKey: 'op-tab-w2',
      timestamp: 2000,
    };

    const outcome = mergeRemoteOperation(local, remoteOp);
    expect(outcome.conflict).toBeNull();
    expect(outcome.applied).toBe(true);
    expect(outcome.state.draft.widgets[1]?.title).toBe('Tablet Updated Calc');
  });

  it('detects a conflict when two devices concurrently edit the same field', () => {
    const local = makeBaseState();
    local.draft.title = 'Laptop Offline Title';
    local.meta.fieldVersions['draft.title'] = {
      lamport: 2,
      deviceId: 'laptop-a',
      updatedAt: 1000,
    };

    const remoteOp: SyncOperation = {
      opId: 'op-tab-title',
      docId: 'dash-q4-exec',
      userId: 'user-editor',
      deviceId: 'tablet-b',
      deviceLabel: 'Tablet B',
      lamport: 2,
      baseLamport: 0, // Tablet did not see Laptop's lamport 2
      fieldPath: 'draft.title',
      value: 'Tablet Concurrent Title',
      idempotencyKey: 'op-tab-title',
      timestamp: 2000,
    };

    const outcome = mergeRemoteOperation(local, remoteOp);
    expect(outcome.applied).toBe(false);
    expect(outcome.conflict).not.toBeNull();
    expect(outcome.conflict?.fieldPath).toBe('draft.title');
    expect(outcome.conflict?.localValue).toBe('Laptop Offline Title');
    expect(outcome.conflict?.remoteValue).toBe('Tablet Concurrent Title');
  });

  it('ignores operations from the same deviceId without raising conflicts', () => {
    const local = makeBaseState();
    local.meta.fieldVersions['draft.title'] = {
      lamport: 2,
      deviceId: 'laptop-a',
      updatedAt: 1000,
    };
    const sameDeviceOp: SyncOperation = {
      opId: 'op-lap-echo',
      docId: 'dash-q4-exec',
      userId: 'user-editor',
      deviceId: 'laptop-a',
      deviceLabel: 'Laptop A',
      lamport: 5,
      baseLamport: 0,
      fieldPath: 'draft.title',
      value: 'Echo Title',
      idempotencyKey: 'op-lap-echo',
      timestamp: 2000,
    };
    const outcome = mergeRemoteOperation(local, sameDeviceOp);
    expect(outcome.conflict).toBeNull();
    expect(outcome.applied).toBe(false);
  });
});
