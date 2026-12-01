import { create } from 'zustand';
import {
  CURRENT_SCHEMA_VERSION,
  ROLE_CAPABILITIES,
  createDefaultWidget,
  hasCapability,
  type CalculatorTempState,
  type ConflictItem,
  type DashboardDraft,
  type DashboardRecord,
  type PendingAction,
  type SessionState,
  type UserProfile,
  type VersionStamp,
  type WidgetConfig,
  type WidgetType,
  type WizardStep,
} from '@statesync/shared';
import { apiClient } from '../api/client';
import {
  deleteLocalSnapshot,
  loadLatestLocalSnapshot,
  type QueuedOperationRow,
} from '../storage/localStore';
import { syncEngine, type ConnectivityStatus } from '../sync/syncEngine';

const TOKEN_KEY = 'statesync_auth_token';
const DEVICE_ID_KEY = 'statesync_device_id';
const DEVICE_LABEL_KEY = 'statesync_device_label';

export function getOrCreateDeviceId(): string {
  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = `dev-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

export function getOrCreateDeviceLabel(): string {
  let label = localStorage.getItem(DEVICE_LABEL_KEY);
  if (!label) {
    label = /tablet|ipad/i.test(navigator.userAgent) ? 'Tablet' : 'Laptop Browser';
    localStorage.setItem(DEVICE_LABEL_KEY, label);
  }
  return label;
}

function recordToDraft(rec: DashboardRecord): DashboardDraft {
  return {
    dashboardId: rec.id,
    title: rec.title,
    description: rec.description,
    dataSourceId: rec.dataSourceId,
    widgets: rec.widgets,
    publishedVersion: rec.publishedVersion,
    status: rec.status,
    lastPublishedAt: rec.lastPublishedAt,
  };
}

export interface AppState {
  token: string | null;
  user: UserProfile | null;
  deviceId: string;
  deviceLabel: string;
  dashboards: DashboardRecord[];
  activeRoute: 'list' | 'builder' | 'demo';
  historyStack: string[];
  currentStep: WizardStep;
  stepCompletion: Record<WizardStep, boolean>;
  selectedWidgetIds: string[];
  openPanels: string[];
  activeInspectorTab: 'properties' | 'data' | 'temp';
  draft: DashboardDraft | null;
  calculatorTemp: Record<string, CalculatorTempState>;
  scratchNotes: string;
  pendingActions: PendingAction[];
  revision: number;
  unsavedChangeCount: number;
  lamportClock: number;
  fieldVersions: Record<string, VersionStamp>;
  lastCaptureTimestamp: number;
  lastSnapshot: SessionState | null;
  resumeCandidate: SessionState | null;
  resumeWarning: string | undefined;
  staleThresholdHours: number;
  permissionNotice: string | null;

  // Sync & connectivity state
  syncStatus: ConnectivityStatus;
  simulatedOffline: boolean;
  wsConnected: boolean;
  pendingOpCount: number;
  recentOps: QueuedOperationRow[];
  conflicts: ConflictItem[];
  conflictLog: ConflictItem[];
  conflictModalOpen: boolean;
  lastPublishNote: string | null;

  loading: boolean;
  error: string | null;

  initializeAuth: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  fetchDashboards: () => Promise<void>;
  openDashboard: (dashboardId: string) => void;
  createNewDashboard: () => Promise<void>;
  setActiveRoute: (route: 'list' | 'builder' | 'demo') => void;
  setWizardStep: (step: WizardStep) => void;
  updateDraftFields: (patch: Partial<DashboardDraft>) => void;
  addWidget: (type: WidgetType) => void;
  updateWidget: (widgetId: string, patch: Partial<WidgetConfig>) => void;
  removeWidget: (widgetId: string) => void;
  selectWidget: (widgetId: string | null) => void;
  setActiveInspectorTab: (tab: 'properties' | 'data' | 'temp') => void;
  togglePanel: (panel: string) => void;
  updateCalculatorTemp: (widgetId: string, patch: Partial<CalculatorTempState>) => void;
  setScratchNotes: (notes: string) => void;
  setLastSnapshot: (snapshot: SessionState) => void;
  buildCurrentSnapshot: () => SessionState | null;
  checkResumeCandidate: (userId: string) => Promise<void>;
  applySessionSnapshot: (snapshot: SessionState) => void;
  discardResumeCandidate: (snapshot: SessionState) => Promise<void>;
  setStaleThresholdHours: (hours: number) => void;
  bumpLamportAndFieldVersion: (fieldPath: string, lamport: number, timestamp: number) => void;
  setSyncStatus: (status: ConnectivityStatus) => void;
  setWsConnected: (connected: boolean) => void;
  setSimulatedOffline: (offline: boolean) => void;
  setQueueTelemetry: (pendingCount: number, recentOps: QueuedOperationRow[]) => void;
  addConflict: (conflict: ConflictItem) => void;
  resolveConflict: (conflictId: string, choice: 'local' | 'remote' | 'custom', customValue?: unknown) => void;
  setConflictModalOpen: (open: boolean) => void;
  applyRemoteMergedState: (merged: SessionState) => void;
  applyTabMirrorState: (snapshot: SessionState) => void;
  refreshUserRole: () => Promise<void>;
  saveDraftToServer: () => Promise<void>;
  publishDraftToServer: (options?: { simulateInterrupt?: boolean; idempotencyKey?: string }) => Promise<void>;
  setError: (msg: string | null) => void;
  clearError: () => void;
  clearPermissionNotice: () => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  token: localStorage.getItem(TOKEN_KEY),
  user: null,
  deviceId: getOrCreateDeviceId(),
  deviceLabel: getOrCreateDeviceLabel(),
  dashboards: [],
  activeRoute: 'list',
  historyStack: ['/dashboards'],
  currentStep: 1,
  stepCompletion: { 1: false, 2: false, 3: false, 4: false, 5: false },
  selectedWidgetIds: [],
  openPanels: ['inspector'],
  activeInspectorTab: 'properties',
  draft: null,
  calculatorTemp: {},
  scratchNotes: '',
  pendingActions: [],
  revision: 1,
  unsavedChangeCount: 0,
  lamportClock: 1,
  fieldVersions: {},
  lastCaptureTimestamp: 0,
  lastSnapshot: null,
  resumeCandidate: null,
  resumeWarning: undefined,
  staleThresholdHours: 24,
  permissionNotice: null,

  syncStatus: navigator.onLine ? 'online' : 'offline',
  simulatedOffline: false,
  wsConnected: false,
  pendingOpCount: 0,
  recentOps: [],
  conflicts: [],
  conflictLog: [],
  conflictModalOpen: false,
  lastPublishNote: null,

  loading: false,
  error: null,

  initializeAuth: async () => {
    const token = get().token;
    if (!token) return;
    set({ loading: true, error: null });
    try {
      const { user } = await apiClient.me(token);
      const { dashboards } = await apiClient.listDashboards(token);
      set({ user, dashboards, loading: false });
      syncEngine.connect(token, user.id, get().deviceId);
      await syncEngine.refreshPendingMetrics();
      await get().checkResumeCandidate(user.id);
    } catch {
      localStorage.removeItem(TOKEN_KEY);
      set({ token: null, user: null, dashboards: [], loading: false });
    }
  },

  login: async (email, password) => {
    set({ loading: true, error: null, permissionNotice: null });
    try {
      const { token, user } = await apiClient.login(email, password, get().deviceId);
      localStorage.setItem(TOKEN_KEY, token);
      const { dashboards } = await apiClient.listDashboards(token);
      set({ token, user, dashboards, loading: false });
      syncEngine.connect(token, user.id, get().deviceId);
      await syncEngine.refreshPendingMetrics();
      await get().checkResumeCandidate(user.id);
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : 'Login failed',
      });
      throw err;
    }
  },

  logout: async () => {
    syncEngine.disconnect();
    const token = get().token;
    if (token) {
      try {
        await apiClient.logout(token);
      } catch {
        // Ignore
      }
    }
    localStorage.removeItem(TOKEN_KEY);
    set({
      token: null,
      user: null,
      dashboards: [],
      draft: null,
      activeRoute: 'list',
      resumeCandidate: null,
      resumeWarning: undefined,
      permissionNotice: null,
      conflicts: [],
    });
  },

  fetchDashboards: async () => {
    const token = get().token;
    if (!token) return;
    const { dashboards } = await apiClient.listDashboards(token);
    set({ dashboards });
  },

  openDashboard: (dashboardId) => {
    const found = get().dashboards.find((d) => d.id === dashboardId);
    if (!found) return;
    const draft = recordToDraft(found);
    set((state) => ({
      draft,
      activeRoute: 'builder',
      historyStack: [...state.historyStack, `/builder/${dashboardId}`].slice(-10),
      currentStep: draft.dataSourceId ? (draft.widgets.length > 0 ? 3 : 2) : 1,
      stepCompletion: {
        1: Boolean(draft.dataSourceId),
        2: draft.widgets.length > 0,
        3: draft.widgets.length > 0,
        4: draft.status === 'published',
        5: draft.status === 'published',
      },
      selectedWidgetIds: draft.widgets[0] ? [draft.widgets[0].id] : [],
      unsavedChangeCount: 0,
      revision: state.revision + 1,
    }));
  },

  createNewDashboard: async () => {
    const { token } = get();
    if (!token) return;
    set({ loading: true, error: null });
    try {
      const { dashboard } = await apiClient.createDashboard(token, {
        title: `Analytics Board ${get().dashboards.length + 1}`,
        description: 'New multi-step analytics dashboard',
        dataSourceId: null,
        widgets: [],
      });
      set((state) => ({
        dashboards: [dashboard, ...state.dashboards],
        draft: recordToDraft(dashboard),
        activeRoute: 'builder',
        historyStack: [...state.historyStack, `/builder/${dashboard.id}`].slice(-10),
        currentStep: 1,
        stepCompletion: { 1: false, 2: false, 3: false, 4: false, 5: false },
        selectedWidgetIds: [],
        unsavedChangeCount: 0,
        revision: state.revision + 1,
        loading: false,
      }));
    } catch (err) {
      set({ loading: false, error: err instanceof Error ? err.message : 'Failed to create' });
    }
  },

  setActiveRoute: (route) => {
    set((state) => ({
      activeRoute: route,
      historyStack: [...state.historyStack, `/${route}`].slice(-10),
      revision: state.revision + 1,
    }));
  },

  setWizardStep: (step) => {
    set((state) => {
      const nextCompletion = { ...state.stepCompletion };
      if (state.draft?.dataSourceId) nextCompletion[1] = true;
      if ((state.draft?.widgets.length ?? 0) > 0) nextCompletion[2] = true;
      if (step >= 4 && (state.draft?.widgets.length ?? 0) > 0) nextCompletion[3] = true;
      if (step === 5) nextCompletion[4] = true;
      return {
        currentStep: step,
        stepCompletion: nextCompletion,
        revision: state.revision + 1,
        unsavedChangeCount: state.unsavedChangeCount + 1,
      };
    });
    void syncEngine.recordAndSyncOperation('workflow.currentStep', step);
  },

  updateDraftFields: (patch) => {
    set((state) => {
      if (!state.draft) return state;
      const nextDraft = { ...state.draft, ...patch };
      return {
        draft: nextDraft,
        stepCompletion: {
          ...state.stepCompletion,
          1: Boolean(nextDraft.dataSourceId),
          2: nextDraft.widgets.length > 0,
        },
        revision: state.revision + 1,
        unsavedChangeCount: state.unsavedChangeCount + 1,
      };
    });
    if (patch.title !== undefined) {
      void syncEngine.recordAndSyncOperation('draft.title', patch.title);
    }
    if (patch.description !== undefined) {
      void syncEngine.recordAndSyncOperation('draft.description', patch.description);
    }
    if (patch.dataSourceId !== undefined) {
      void syncEngine.recordAndSyncOperation('draft.dataSourceId', patch.dataSourceId);
    }
  },

  addWidget: (type) => {
    let createdWidget: WidgetConfig | null = null;
    set((state) => {
      if (!state.draft) return state;
      const widget = createDefaultWidget(type, state.draft.dataSourceId, state.draft.widgets.length + 1);
      createdWidget = widget;
      const nextWidgets = [...state.draft.widgets, widget];
      const nextTemp = { ...state.calculatorTemp };
      if (type === 'calculator') {
        nextTemp[widget.id] = {
          widgetId: widget.id,
          scratchInputs: [],
          pendingInput: '',
          intermediateResult: null,
          expressionPreview: '',
          notes: '',
          updatedAt: Date.now(),
        };
      }
      return {
        draft: { ...state.draft, widgets: nextWidgets },
        selectedWidgetIds: [widget.id],
        calculatorTemp: nextTemp,
        stepCompletion: { ...state.stepCompletion, 2: true },
        revision: state.revision + 1,
        unsavedChangeCount: state.unsavedChangeCount + 1,
      };
    });
    if (createdWidget) {
      const w = createdWidget as WidgetConfig;
      void syncEngine.recordAndSyncOperation(`draft.widget.${w.id}`, w);
    }
  },

  updateWidget: (widgetId, patch) => {
    let updatedWidget: WidgetConfig | undefined;
    set((state) => {
      if (!state.draft) return state;
      const nextWidgets = state.draft.widgets.map((w) => {
        if (w.id === widgetId) {
          updatedWidget = { ...w, ...patch };
          return updatedWidget;
        }
        return w;
      });
      return {
        draft: { ...state.draft, widgets: nextWidgets },
        revision: state.revision + 1,
        unsavedChangeCount: state.unsavedChangeCount + 1,
      };
    });
    if (updatedWidget) {
      void syncEngine.recordAndSyncOperation(`draft.widget.${widgetId}`, updatedWidget);
    }
  },

  removeWidget: (widgetId) => {
    set((state) => {
      if (!state.draft) return state;
      const nextWidgets = state.draft.widgets.filter((w) => w.id !== widgetId);
      return {
        draft: { ...state.draft, widgets: nextWidgets },
        selectedWidgetIds: state.selectedWidgetIds.filter((id) => id !== widgetId),
        revision: state.revision + 1,
        unsavedChangeCount: state.unsavedChangeCount + 1,
      };
    });
    void syncEngine.recordAndSyncOperation(`draft.widget.${widgetId}`, null);
  },

  selectWidget: (widgetId) => {
    const nextSel = widgetId ? [widgetId] : [];
    set((state) => ({
      selectedWidgetIds: nextSel,
      revision: state.revision + 1,
    }));
    void syncEngine.recordAndSyncOperation('selection.selectedWidgetIds', nextSel);
  },

  setActiveInspectorTab: (tab) => {
    set((state) => ({ activeInspectorTab: tab, revision: state.revision + 1 }));
    void syncEngine.recordAndSyncOperation('ui.activeTab', tab);
  },

  togglePanel: (panel) => {
    set((state) => ({
      openPanels: state.openPanels.includes(panel)
        ? state.openPanels.filter((p) => p !== panel)
        : [...state.openPanels, panel],
      revision: state.revision + 1,
    }));
  },

  updateCalculatorTemp: (widgetId, patch) => {
    let nextCalc: CalculatorTempState | undefined;
    set((state) => {
      const existing: CalculatorTempState = state.calculatorTemp[widgetId] ?? {
        widgetId,
        scratchInputs: [],
        pendingInput: '',
        intermediateResult: null,
        expressionPreview: '',
        notes: '',
        updatedAt: Date.now(),
      };
      nextCalc = { ...existing, ...patch, updatedAt: Date.now() };
      return {
        calculatorTemp: {
          ...state.calculatorTemp,
          [widgetId]: nextCalc,
        },
        revision: state.revision + 1,
        unsavedChangeCount: state.unsavedChangeCount + 1,
      };
    });
    if (nextCalc) {
      void syncEngine.recordAndSyncOperation(`temp.calculator.${widgetId}`, nextCalc);
    }
  },

  setScratchNotes: (notes) => {
    set((state) => ({
      scratchNotes: notes,
      revision: state.revision + 1,
      unsavedChangeCount: state.unsavedChangeCount + 1,
    }));
    void syncEngine.recordAndSyncOperation('temp.scratchNotes', notes);
  },

  setLastSnapshot: (snapshot) => set({ lastSnapshot: snapshot }),

  buildCurrentSnapshot: () => {
    const s = get();
    if (!s.user || !s.draft) return null;
    return {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      userId: s.user.id,
      docId: s.draft.dashboardId,
      ui: {
        scrollY: Math.round(window.scrollY),
        scrollX: Math.round(window.scrollX),
        openPanels: s.openPanels,
        activeTab: s.activeInspectorTab,
      },
      navigation: {
        route: s.activeRoute,
        historyStack: s.historyStack,
      },
      workflow: {
        currentStep: s.currentStep,
        stepCompletion: s.stepCompletion,
      },
      selection: {
        selectedWidgetIds: s.selectedWidgetIds,
      },
      draft: s.draft,
      temp: {
        calculatorInputs: s.calculatorTemp,
        scratchNotes: s.scratchNotes,
      },
      permissions: {
        role: s.user.role,
        capabilities: [...ROLE_CAPABILITIES[s.user.role]],
      },
      pendingActions: s.pendingActions,
      meta: {
        deviceId: s.deviceId,
        deviceLabel: s.deviceLabel,
        lastActiveAt: s.lastCaptureTimestamp || Date.now(),
        revision: s.revision,
        unsavedChangeCount: s.unsavedChangeCount,
        lamportClock: s.lamportClock,
        fieldVersions: s.fieldVersions,
      },
    };
  },

  checkResumeCandidate: async (userId) => {
    const localRes = await loadLatestLocalSnapshot(userId);
    let remoteSnap: SessionState | null = null;

    const token = get().token;
    if (token && !get().simulatedOffline && navigator.onLine) {
      try {
        const res = await apiClient.fetchLatestRemoteSnapshot(token);
        remoteSnap = res.snapshot;
      } catch {
        // Offline or server unavailable
      }
    }

    if (localRes?.corrupted && !remoteSnap) {
      set({ error: localRes.warning ?? 'Recovered safely from corrupted local snapshot.' });
      return;
    }

    const localSnap = localRes?.state ?? null;
    let chosen: SessionState | null = null;
    let warning: string | undefined = localRes?.warning;

    if (remoteSnap && localSnap) {
      // Pick whichever has higher lamport clock or newer timestamp
      if (
        remoteSnap.meta.lamportClock > localSnap.meta.lamportClock ||
        remoteSnap.meta.lastActiveAt > localSnap.meta.lastActiveAt
      ) {
        chosen = remoteSnap;
        warning = undefined;
      } else {
        chosen = localSnap;
      }
    } else {
      chosen = remoteSnap ?? localSnap;
    }

    if (!chosen) return;

    const isOtherDevice = chosen.meta.deviceId !== get().deviceId;
    const hasMeaningfulWork =
      chosen.meta.unsavedChangeCount > 0 ||
      chosen.workflow.currentStep > 1 ||
      Object.keys(chosen.temp.calculatorInputs).length > 0 ||
      chosen.navigation.route === 'builder' ||
      isOtherDevice;

    if (hasMeaningfulWork) {
      set({
        resumeCandidate: chosen,
        resumeWarning: warning,
      });
    }
  },

  applySessionSnapshot: (snapshot) => {
    const currentUser = get().user;
    let notice: string | null = null;
    if (snapshot.permissions.downgradedFrom && snapshot.permissions.reason) {
      notice = snapshot.permissions.reason;
    } else if (
      currentUser &&
      snapshot.permissions.role !== currentUser.role &&
      !hasCapability(currentUser.role, 'dashboard:edit')
    ) {
      notice = `Your role changed from "${snapshot.permissions.role}" to "${currentUser.role}". Restored in read-only mode.`;
    }

    set({
      activeRoute: snapshot.navigation.route === 'list' ? 'builder' : snapshot.navigation.route,
      historyStack: snapshot.navigation.historyStack,
      currentStep: snapshot.workflow.currentStep,
      stepCompletion: snapshot.workflow.stepCompletion,
      selectedWidgetIds: snapshot.selection.selectedWidgetIds,
      openPanels: snapshot.ui.openPanels,
      activeInspectorTab: snapshot.ui.activeTab,
      draft: snapshot.draft,
      calculatorTemp: snapshot.temp.calculatorInputs,
      scratchNotes: snapshot.temp.scratchNotes,
      pendingActions: snapshot.pendingActions,
      revision: snapshot.meta.revision + 1,
      unsavedChangeCount: snapshot.meta.unsavedChangeCount,
      lamportClock: Math.max(get().lamportClock, snapshot.meta.lamportClock),
      fieldVersions: snapshot.meta.fieldVersions,
      lastSnapshot: snapshot,
      resumeCandidate: null,
      resumeWarning: undefined,
      permissionNotice: notice,
    });
    requestAnimationFrame(() => {
      window.scrollTo({
        left: snapshot.ui.scrollX,
        top: snapshot.ui.scrollY,
        behavior: 'instant' as ScrollBehavior,
      });
    });
    // Also fetch any operations missed after snapshot
    void syncEngine.requestMissedOps();
  },

  discardResumeCandidate: async (snapshot) => {
    await deleteLocalSnapshot(snapshot.userId, snapshot.docId);
    set({ resumeCandidate: null, resumeWarning: undefined });
  },

  setStaleThresholdHours: (hours) => set({ staleThresholdHours: hours }),

  bumpLamportAndFieldVersion: (fieldPath, lamport, timestamp) => {
    set((state) => ({
      lamportClock: Math.max(state.lamportClock, lamport),
      fieldVersions: {
        ...state.fieldVersions,
        [fieldPath]: {
          lamport,
          deviceId: state.deviceId,
          updatedAt: timestamp,
        },
      },
    }));
  },

  setSyncStatus: (syncStatus) => set({ syncStatus }),
  setWsConnected: (wsConnected) => set({ wsConnected }),

  setSimulatedOffline: (offline) => {
    set({ simulatedOffline: offline });
    const { token, user, deviceId } = get();
    if (offline) {
      syncEngine.disconnect();
      set({ syncStatus: 'offline' });
    } else if (token && user) {
      syncEngine.connect(token, user.id, deviceId);
      void syncEngine.flushQueue();
    }
  },

  setQueueTelemetry: (pendingOpCount, recentOps) => set({ pendingOpCount, recentOps }),

  addConflict: (conflict) => {
    set((state) => {
      const exists = state.conflicts.some(
        (c) =>
          !c.resolved &&
          c.fieldPath === conflict.fieldPath &&
          c.remoteOpId === conflict.remoteOpId,
      );
      if (exists) return state;
      return {
        conflicts: [...state.conflicts, conflict],
        conflictLog: [conflict, ...state.conflictLog].slice(0, 50),
        conflictModalOpen: true,
        syncStatus: 'conflict',
      };
    });
  },

  resolveConflict: (conflictId, choice, customValue) => {
    const conflict = get().conflicts.find((c) => c.conflictId === conflictId);
    if (!conflict) return;

    const chosenValue =
      choice === 'local'
        ? conflict.localValue
        : choice === 'remote'
          ? conflict.remoteValue
          : customValue;

    set((state) => {
      const nextConflicts = state.conflicts.map((c) =>
        c.conflictId === conflictId ? { ...c, resolved: true } : c,
      );
      const nextLog = state.conflictLog.map((c) =>
        c.conflictId === conflictId ? { ...c, resolved: true } : c,
      );
      const anyOpen = nextConflicts.some((c) => !c.resolved);
      return {
        conflicts: nextConflicts,
        conflictLog: nextLog,
        conflictModalOpen: anyOpen,
        lamportClock: Math.max(state.lamportClock, conflict.localLamport, conflict.remoteLamport) + 1,
        syncStatus: anyOpen
          ? 'conflict'
          : state.simulatedOffline || !navigator.onLine
            ? 'offline'
            : 'online',
      };
    });

    if (conflict.fieldPath === 'draft.title' && typeof chosenValue === 'string') {
      get().updateDraftFields({ title: chosenValue });
    } else if (conflict.fieldPath === 'draft.description' && typeof chosenValue === 'string') {
      get().updateDraftFields({ description: chosenValue });
    } else if (conflict.fieldPath === 'draft.dataSourceId') {
      get().updateDraftFields({ dataSourceId: (chosenValue as string | null) ?? null });
    } else if (conflict.fieldPath === 'temp.scratchNotes' && typeof chosenValue === 'string') {
      get().setScratchNotes(chosenValue);
    } else if (conflict.fieldPath.startsWith('draft.widget.')) {
      const widgetId = conflict.fieldPath.slice('draft.widget.'.length);
      if (chosenValue === null) {
        get().removeWidget(widgetId);
      } else if (chosenValue && typeof chosenValue === 'object') {
        get().updateWidget(widgetId, chosenValue as WidgetConfig);
      }
    }
  },

  setConflictModalOpen: (conflictModalOpen) => set({ conflictModalOpen }),

  applyRemoteMergedState: (merged) => {
    set({
      draft: merged.draft,
      currentStep: merged.workflow.currentStep,
      stepCompletion: merged.workflow.stepCompletion,
      selectedWidgetIds: merged.selection.selectedWidgetIds,
      calculatorTemp: merged.temp.calculatorInputs,
      scratchNotes: merged.temp.scratchNotes,
      activeInspectorTab: merged.ui.activeTab,
      lamportClock: merged.meta.lamportClock,
      fieldVersions: merged.meta.fieldVersions,
      revision: merged.meta.revision,
    });
  },

  applyTabMirrorState: (snapshot) => {
    const current = get();
    if (!current.user || current.user.id !== snapshot.userId) return;
    if (snapshot.meta.revision <= current.revision && current.draft?.dashboardId === snapshot.docId) {
      return;
    }
    set({
      draft: snapshot.draft,
      currentStep: snapshot.workflow.currentStep,
      stepCompletion: snapshot.workflow.stepCompletion,
      selectedWidgetIds: snapshot.selection.selectedWidgetIds,
      calculatorTemp: snapshot.temp.calculatorInputs,
      scratchNotes: snapshot.temp.scratchNotes,
      activeInspectorTab: snapshot.ui.activeTab,
      pendingActions: snapshot.pendingActions,
      revision: snapshot.meta.revision,
      unsavedChangeCount: snapshot.meta.unsavedChangeCount,
      lamportClock: Math.max(current.lamportClock, snapshot.meta.lamportClock),
      fieldVersions: snapshot.meta.fieldVersions,
    });
  },

  refreshUserRole: async () => {
    const token = get().token;
    const prevUser = get().user;
    if (!token || !prevUser) return;
    try {
      const { user } = await apiClient.me(token);
      if (user.role !== prevUser.role) {
        const notice = !hasCapability(user.role, 'dashboard:edit')
          ? `Role updated from "${prevUser.role}" to "${user.role}". Editing disabled (read-only).`
          : `Role updated from "${prevUser.role}" to "${user.role}".`;
        set({ user, permissionNotice: notice });
      }
    } catch {
      // Ignore
    }
  },

  saveDraftToServer: async () => {
    const { token, draft } = get();
    if (!token || !draft) return;
    set({ loading: true, error: null });
    try {
      const { dashboard } = await apiClient.updateDashboard(token, draft.dashboardId, {
        title: draft.title,
        description: draft.description,
        dataSourceId: draft.dataSourceId,
        widgets: draft.widgets,
      });
      set((state) => ({
        loading: false,
        unsavedChangeCount: 0,
        dashboards: state.dashboards.map((d) => (d.id === dashboard.id ? dashboard : d)),
      }));
    } catch (err) {
      set({ loading: false, error: err instanceof Error ? err.message : 'Save failed' });
    }
  },

  publishDraftToServer: async (options) => {
    const { token, draft, pendingActions, revision } = get();
    if (!token || !draft) return;

    const existingPending = pendingActions.find(
      (a) => a.type === 'publish' && a.dashboardId === draft.dashboardId && a.status !== 'completed',
    );
    const idempotencyKey =
      options?.idempotencyKey ??
      existingPending?.idempotencyKey ??
      `pub-${draft.dashboardId}-r${revision}-${Date.now().toString(36)}`;

    const now = Date.now();
    const activeAction: PendingAction = {
      id: existingPending?.id ?? `act-${idempotencyKey}`,
      type: 'publish',
      dashboardId: draft.dashboardId,
      idempotencyKey,
      stage: 'validating',
      status: 'in_progress',
      attempts: (existingPending?.attempts ?? 0) + 1,
      createdAt: existingPending?.createdAt ?? now,
      updatedAt: now,
    };

    set((state) => ({
      loading: true,
      error: null,
      lastPublishNote: null,
      pendingActions: [
        ...state.pendingActions.filter((a) => a.id !== activeAction.id),
        activeAction,
      ],
      revision: state.revision + 1,
    }));

    try {
      await apiClient.updateDashboard(token, draft.dashboardId, {
        title: draft.title,
        description: draft.description,
        dataSourceId: draft.dataSourceId,
        widgets: draft.widgets,
      });

      const res = await apiClient.publishDashboard(token, draft.dashboardId, {
        idempotencyKey,
        interruptAfterStage: options?.simulateInterrupt ? 'preparing' : undefined,
      });

      if (res.interrupted) {
        set((state) => ({
          loading: false,
          draft: state.draft ? { ...state.draft, status: 'publishing' } : null,
          pendingActions: state.pendingActions.map((a) =>
            a.id === activeAction.id
              ? { ...a, stage: 'preparing', status: 'in_progress', updatedAt: Date.now() }
              : a,
          ),
          lastPublishNote: res.message ?? 'Publish interrupted midway. Safe to resume.',
          revision: state.revision + 1,
        }));
        return;
      }

      if (res.dashboard) {
        const publishedDash = res.dashboard;
        set((state) => ({
          loading: false,
          unsavedChangeCount: 0,
          draft: recordToDraft(publishedDash),
          stepCompletion: { ...state.stepCompletion, 5: true },
          pendingActions: state.pendingActions.map((a) =>
            a.id === activeAction.id
              ? { ...a, stage: 'completed', status: 'completed', updatedAt: Date.now() }
              : a,
          ),
          lastPublishNote: res.idempotentReplay
            ? `Idempotent replay: v${publishedDash.publishedVersion} already committed for key ${idempotencyKey}.`
            : `Published v${publishedDash.publishedVersion} (key: ${idempotencyKey}).`,
          dashboards: state.dashboards.map((d) =>
            d.id === publishedDash.id ? publishedDash : d,
          ),
          revision: state.revision + 1,
        }));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Publish failed';
      set((state) => ({
        loading: false,
        error: msg,
        pendingActions: state.pendingActions.map((a) =>
          a.id === activeAction.id
            ? { ...a, stage: 'failed', status: 'failed', error: msg, updatedAt: Date.now() }
            : a,
        ),
        revision: state.revision + 1,
      }));
    }
  },

  setError: (error) => set({ error }),
  clearError: () => set({ error: null }),
  clearPermissionNotice: () => set({ permissionNotice: null }),
}));
