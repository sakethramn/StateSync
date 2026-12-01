import type {
  CalculatorTempState,
  WidgetConfig,
  WizardStep,
} from './types.js';
import type { SessionState } from './sessionState.js';

export interface SyncOperation {
  opId: string;
  docId: string;
  userId: string;
  deviceId: string;
  deviceLabel: string;
  lamport: number;
  baseLamport: number;
  fieldPath: string;
  value: unknown;
  idempotencyKey: string;
  timestamp: number;
}

export interface StoredServerOperation extends SyncOperation {
  seq: number;
}

export interface ConflictItem {
  conflictId: string;
  docId: string;
  fieldPath: string;
  localValue: unknown;
  localDeviceId: string;
  localDeviceLabel: string;
  localLamport: number;
  remoteValue: unknown;
  remoteDeviceId: string;
  remoteDeviceLabel: string;
  remoteLamport: number;
  remoteOpId: string;
  detectedAt: number;
  resolved: boolean;
}

export interface MergeOutcome {
  state: SessionState;
  applied: boolean;
  conflict: ConflictItem | null;
}

export function isDraftMutationPath(fieldPath: string): boolean {
  return (
    fieldPath.startsWith('draft.') ||
    fieldPath.startsWith('temp.') ||
    fieldPath.startsWith('workflow.')
  );
}

export function getFieldValue(state: SessionState, fieldPath: string): unknown {
  if (fieldPath === 'draft.title') return state.draft.title;
  if (fieldPath === 'draft.description') return state.draft.description;
  if (fieldPath === 'draft.dataSourceId') return state.draft.dataSourceId;
  if (fieldPath === 'draft.widgets') return state.draft.widgets;
  if (fieldPath.startsWith('draft.widget.')) {
    const widgetId = fieldPath.slice('draft.widget.'.length);
    return state.draft.widgets.find((w) => w.id === widgetId) ?? null;
  }
  if (fieldPath === 'workflow.currentStep') return state.workflow.currentStep;
  if (fieldPath === 'selection.selectedWidgetIds') return state.selection.selectedWidgetIds;
  if (fieldPath === 'ui.activeTab') return state.ui.activeTab;
  if (fieldPath === 'ui.scrollY') return state.ui.scrollY;
  if (fieldPath === 'temp.scratchNotes') return state.temp.scratchNotes;
  if (fieldPath.startsWith('temp.calculator.')) {
    const widgetId = fieldPath.slice('temp.calculator.'.length);
    return state.temp.calculatorInputs[widgetId] ?? null;
  }
  return undefined;
}

export function setFieldValue(
  state: SessionState,
  fieldPath: string,
  value: unknown,
): SessionState {
  const next: SessionState = {
    ...state,
    draft: { ...state.draft, widgets: [...state.draft.widgets] },
    workflow: { ...state.workflow, stepCompletion: { ...state.workflow.stepCompletion } },
    selection: { ...state.selection },
    ui: { ...state.ui },
    temp: {
      ...state.temp,
      calculatorInputs: { ...state.temp.calculatorInputs },
    },
    meta: {
      ...state.meta,
      fieldVersions: { ...state.meta.fieldVersions },
    },
  };

  if (fieldPath === 'draft.title' && typeof value === 'string') {
    next.draft.title = value;
  } else if (fieldPath === 'draft.description' && typeof value === 'string') {
    next.draft.description = value;
  } else if (fieldPath === 'draft.dataSourceId') {
    next.draft.dataSourceId = (value as string | null) ?? null;
    next.workflow.stepCompletion[1] = Boolean(next.draft.dataSourceId);
  } else if (fieldPath === 'draft.widgets' && Array.isArray(value)) {
    next.draft.widgets = value as WidgetConfig[];
    next.workflow.stepCompletion[2] = next.draft.widgets.length > 0;
  } else if (fieldPath.startsWith('draft.widget.')) {
    const widgetId = fieldPath.slice('draft.widget.'.length);
    const widget = value as WidgetConfig | null;
    if (widget === null) {
      next.draft.widgets = next.draft.widgets.filter((w) => w.id !== widgetId);
    } else {
      const exists = next.draft.widgets.some((w) => w.id === widgetId);
      next.draft.widgets = exists
        ? next.draft.widgets.map((w) => (w.id === widgetId ? widget : w))
        : [...next.draft.widgets, widget];
    }
    next.workflow.stepCompletion[2] = next.draft.widgets.length > 0;
  } else if (fieldPath === 'workflow.currentStep' && typeof value === 'number') {
    next.workflow.currentStep = value as WizardStep;
  } else if (fieldPath === 'selection.selectedWidgetIds' && Array.isArray(value)) {
    next.selection.selectedWidgetIds = value as string[];
  } else if (
    fieldPath === 'ui.activeTab' &&
    (value === 'properties' || value === 'data' || value === 'temp')
  ) {
    next.ui.activeTab = value;
  } else if (fieldPath === 'ui.scrollY' && typeof value === 'number') {
    next.ui.scrollY = value;
  } else if (fieldPath === 'temp.scratchNotes' && typeof value === 'string') {
    next.temp.scratchNotes = value;
  } else if (fieldPath.startsWith('temp.calculator.')) {
    const widgetId = fieldPath.slice('temp.calculator.'.length);
    if (value && typeof value === 'object') {
      next.temp.calculatorInputs[widgetId] = value as CalculatorTempState;
    }
  }

  return next;
}

function stableEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Applies a remote operation onto local SessionState with field-level conflict detection.
 * - Non-overlapping fieldPaths merge automatically.
 * - Overlapping edits to the same fieldPath from two distinct devices where the remote
 *   operation's baseLamport is strictly behind the local field version (concurrent edit)
 *   produce a ConflictItem instead of silently overwriting local changes.
 */
export function mergeRemoteOperation(
  localState: SessionState,
  op: SyncOperation,
  now = Date.now(),
): MergeOutcome {
  if (op.docId !== localState.docId) {
    return { state: localState, applied: false, conflict: null };
  }

  const nextClock = Math.max(localState.meta.lamportClock, op.lamport) + 1;

  // Same device (or same value) never conflicts
  if (op.deviceId === localState.meta.deviceId) {
    return {
      state: {
        ...localState,
        meta: { ...localState.meta, lamportClock: nextClock },
      },
      applied: false,
      conflict: null,
    };
  }

  const localStamp = localState.meta.fieldVersions[op.fieldPath];
  const localVal = getFieldValue(localState, op.fieldPath);

  // Detect concurrent overlapping edit on the same fieldPath
  if (
    localStamp &&
    localStamp.deviceId !== op.deviceId &&
    op.baseLamport < localStamp.lamport &&
    !stableEqual(localVal, op.value)
  ) {
    const conflict: ConflictItem = {
      conflictId: `conf-${op.opId}`,
      docId: op.docId,
      fieldPath: op.fieldPath,
      localValue: localVal,
      localDeviceId: localState.meta.deviceId,
      localDeviceLabel: localState.meta.deviceLabel,
      localLamport: localStamp.lamport,
      remoteValue: op.value,
      remoteDeviceId: op.deviceId,
      remoteDeviceLabel: op.deviceLabel,
      remoteLamport: op.lamport,
      remoteOpId: op.opId,
      detectedAt: now,
      resolved: false,
    };

    return {
      state: {
        ...localState,
        meta: { ...localState.meta, lamportClock: nextClock },
      },
      applied: false,
      conflict,
    };
  }

  const updated = setFieldValue(localState, op.fieldPath, op.value);
  updated.meta.lamportClock = nextClock;
  updated.meta.revision = localState.meta.revision + 1;
  updated.meta.fieldVersions[op.fieldPath] = {
    lamport: op.lamport,
    deviceId: op.deviceId,
    updatedAt: op.timestamp,
  };

  return {
    state: updated,
    applied: true,
    conflict: null,
  };
}
