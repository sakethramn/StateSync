import {
  ROLE_CAPABILITIES,
  type CalculatorTempState,
  type Capability,
  type DashboardDraft,
  type Role,
  type WizardStep,
} from './types.js';

export const CURRENT_SCHEMA_VERSION = 2;

export interface VersionStamp {
  lamport: number;
  deviceId: string;
  updatedAt: number;
}

export type PendingActionStage =
  | 'queued'
  | 'validating'
  | 'preparing'
  | 'publishing'
  | 'finalizing'
  | 'completed'
  | 'failed';

export interface PendingAction {
  id: string;
  type: 'publish' | 'sync_op';
  dashboardId: string;
  idempotencyKey: string;
  stage: PendingActionStage;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  attempts: number;
  error?: string;
  createdAt: number;
  updatedAt: number;
}

export interface SessionState {
  schemaVersion: number;
  userId: string;
  docId: string;
  ui: {
    scrollY: number;
    scrollX: number;
    openPanels: string[];
    activeTab: 'properties' | 'data' | 'temp';
  };
  navigation: {
    route: 'list' | 'builder' | 'demo';
    historyStack: string[];
  };
  workflow: {
    currentStep: WizardStep;
    stepCompletion: Record<WizardStep, boolean>;
  };
  selection: {
    selectedWidgetIds: string[];
  };
  draft: DashboardDraft;
  temp: {
    calculatorInputs: Record<string, CalculatorTempState>;
    scratchNotes: string;
  };
  permissions: {
    role: Role;
    capabilities: Capability[];
    downgradedFrom?: Role;
    reason?: string;
  };
  pendingActions: PendingAction[];
  meta: {
    deviceId: string;
    deviceLabel: string;
    lastActiveAt: number;
    revision: number;
    unsavedChangeCount: number;
    lamportClock: number;
    fieldVersions: Record<string, VersionStamp>;
  };
}

export interface SnapshotMigrationResult {
  state: SessionState | null;
  migrated: boolean;
  corrupted: boolean;
  warning?: string;
}

export function createInitialSessionState(params: {
  userId: string;
  docId: string;
  role: Role;
  deviceId: string;
  deviceLabel: string;
  draft: DashboardDraft;
}): SessionState {
  const now = Date.now();
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    userId: params.userId,
    docId: params.docId,
    ui: {
      scrollY: 0,
      scrollX: 0,
      openPanels: ['inspector'],
      activeTab: 'properties',
    },
    navigation: {
      route: 'builder',
      historyStack: ['/dashboards', `/builder/${params.docId}`],
    },
    workflow: {
      currentStep: params.draft.dataSourceId ? (params.draft.widgets.length > 0 ? 3 : 2) : 1,
      stepCompletion: {
        1: Boolean(params.draft.dataSourceId),
        2: params.draft.widgets.length > 0,
        3: params.draft.widgets.length > 0,
        4: params.draft.status === 'published',
        5: params.draft.status === 'published',
      },
    },
    selection: {
      selectedWidgetIds: params.draft.widgets[0] ? [params.draft.widgets[0].id] : [],
    },
    draft: params.draft,
    temp: {
      calculatorInputs: {},
      scratchNotes: '',
    },
    permissions: {
      role: params.role,
      capabilities: [...ROLE_CAPABILITIES[params.role]],
    },
    pendingActions: [],
    meta: {
      deviceId: params.deviceId,
      deviceLabel: params.deviceLabel,
      lastActiveAt: now,
      revision: 1,
      unsavedChangeCount: 0,
      lamportClock: 1,
      fieldVersions: {},
    },
  };
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function migrateSessionState(raw: unknown): SnapshotMigrationResult {
  if (!isObjectRecord(raw)) {
    return {
      state: null,
      migrated: false,
      corrupted: true,
      warning: 'Corrupted snapshot payload (not an object). Safe fallback applied.',
    };
  }

  const version = typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 1;
  if (version > CURRENT_SCHEMA_VERSION || version < 1) {
    return {
      state: null,
      migrated: false,
      corrupted: true,
      warning: `Incompatible snapshot schema v${String(raw.schemaVersion)}. Safe fallback applied.`,
    };
  }

  if (
    typeof raw.userId !== 'string' ||
    typeof raw.docId !== 'string' ||
    !isObjectRecord(raw.draft) ||
    !Array.isArray(raw.draft.widgets)
  ) {
    return {
      state: null,
      migrated: false,
      corrupted: true,
      warning: 'Snapshot missing required user, document, or draft fields. Safe fallback applied.',
    };
  }

  const rawUi = isObjectRecord(raw.ui) ? raw.ui : {};
  const rawNav = isObjectRecord(raw.navigation) ? raw.navigation : {};
  const rawWorkflow = isObjectRecord(raw.workflow) ? raw.workflow : {};
  const rawSelection = isObjectRecord(raw.selection) ? raw.selection : {};
  const rawTemp = isObjectRecord(raw.temp) ? raw.temp : {};
  const rawPerms = isObjectRecord(raw.permissions) ? raw.permissions : {};
  const rawMeta = isObjectRecord(raw.meta) ? raw.meta : {};

  const role: Role =
    rawPerms.role === 'viewer' || rawPerms.role === 'editor' || rawPerms.role === 'admin'
      ? rawPerms.role
      : 'editor';

  const rawStep = Number(rawWorkflow.currentStep ?? 1);
  const currentStep: WizardStep =
    rawStep >= 1 && rawStep <= 5 ? (rawStep as WizardStep) : 1;

  const rawCompletion = isObjectRecord(rawWorkflow.stepCompletion)
    ? rawWorkflow.stepCompletion
    : {};

  const migratedState: SessionState = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    userId: raw.userId,
    docId: raw.docId,
    ui: {
      scrollY: typeof rawUi.scrollY === 'number' ? rawUi.scrollY : 0,
      scrollX: typeof rawUi.scrollX === 'number' ? rawUi.scrollX : 0,
      openPanels: Array.isArray(rawUi.openPanels)
        ? (rawUi.openPanels as string[])
        : ['inspector'],
      activeTab:
        rawUi.activeTab === 'data' || rawUi.activeTab === 'temp'
          ? rawUi.activeTab
          : 'properties',
    },
    navigation: {
      route:
        rawNav.route === 'list' || rawNav.route === 'demo' ? rawNav.route : 'builder',
      historyStack: Array.isArray(rawNav.historyStack)
        ? (rawNav.historyStack as string[])
        : [`/builder/${raw.docId}`],
    },
    workflow: {
      currentStep,
      stepCompletion: {
        1: Boolean(rawCompletion[1]),
        2: Boolean(rawCompletion[2]),
        3: Boolean(rawCompletion[3]),
        4: Boolean(rawCompletion[4]),
        5: Boolean(rawCompletion[5]),
      },
    },
    selection: {
      selectedWidgetIds: Array.isArray(rawSelection.selectedWidgetIds)
        ? (rawSelection.selectedWidgetIds as string[])
        : [],
    },
    draft: raw.draft as unknown as DashboardDraft,
    temp: {
      calculatorInputs: isObjectRecord(rawTemp.calculatorInputs)
        ? (rawTemp.calculatorInputs as Record<string, CalculatorTempState>)
        : {},
      scratchNotes: typeof rawTemp.scratchNotes === 'string' ? rawTemp.scratchNotes : '',
    },
    permissions: {
      role,
      capabilities: [...ROLE_CAPABILITIES[role]],
      downgradedFrom:
        rawPerms.downgradedFrom === 'viewer' ||
        rawPerms.downgradedFrom === 'editor' ||
        rawPerms.downgradedFrom === 'admin'
          ? rawPerms.downgradedFrom
          : undefined,
      reason: typeof rawPerms.reason === 'string' ? rawPerms.reason : undefined,
    },
    pendingActions: Array.isArray(raw.pendingActions)
      ? (raw.pendingActions as PendingAction[])
      : [],
    meta: {
      deviceId: typeof rawMeta.deviceId === 'string' ? rawMeta.deviceId : 'legacy-device',
      deviceLabel:
        typeof rawMeta.deviceLabel === 'string' ? rawMeta.deviceLabel : 'Previous Device',
      lastActiveAt:
        typeof rawMeta.lastActiveAt === 'number' ? rawMeta.lastActiveAt : Date.now(),
      revision: typeof rawMeta.revision === 'number' ? rawMeta.revision : 1,
      unsavedChangeCount:
        typeof rawMeta.unsavedChangeCount === 'number' ? rawMeta.unsavedChangeCount : 0,
      lamportClock: typeof rawMeta.lamportClock === 'number' ? rawMeta.lamportClock : 1,
      fieldVersions: isObjectRecord(rawMeta.fieldVersions)
        ? (rawMeta.fieldVersions as Record<string, VersionStamp>)
        : {},
    },
  };

  const wasMigrated = version < CURRENT_SCHEMA_VERSION;
  return {
    state: migratedState,
    migrated: wasMigrated,
    corrupted: false,
    warning: wasMigrated
      ? `Migrated saved session from schema v${version} to v${CURRENT_SCHEMA_VERSION}.`
      : undefined,
  };
}

export function isSnapshotStale(
  state: SessionState,
  thresholdHours = 24,
  now = Date.now(),
): boolean {
  const ageMs = now - state.meta.lastActiveAt;
  return ageMs > thresholdHours * 60 * 60 * 1000;
}

export function formatRelativeTime(timestamp: number, now = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (diffSec < 10) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}
