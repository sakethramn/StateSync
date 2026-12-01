import { create } from 'zustand';
import {
  createDefaultWidget,
  type CalculatorTempState,
  type DashboardDraft,
  type DashboardRecord,
  type UserProfile,
  type WidgetConfig,
  type WidgetType,
  type WizardStep,
} from '@statesync/shared';
import { apiClient } from '../api/client';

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
  saveDraftToServer: () => Promise<void>;
  publishDraftToServer: () => Promise<void>;
  clearError: () => void;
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
    } catch {
      localStorage.removeItem(TOKEN_KEY);
      set({ token: null, user: null, dashboards: [], loading: false });
    }
  },

  login: async (email, password) => {
    set({ loading: true, error: null });
    try {
      const { token, user } = await apiClient.login(email, password, get().deviceId);
      localStorage.setItem(TOKEN_KEY, token);
      const { dashboards } = await apiClient.listDashboards(token);
      set({ token, user, dashboards, loading: false });
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : 'Login failed',
      });
      throw err;
    }
  },

  logout: async () => {
    const token = get().token;
    if (token) {
      try {
        await apiClient.logout(token);
      } catch {
        // Ignore network errors during logout
      }
    }
    localStorage.removeItem(TOKEN_KEY);
    set({
      token: null,
      user: null,
      dashboards: [],
      draft: null,
      activeRoute: 'list',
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
    set({
      draft,
      activeRoute: 'builder',
      historyStack: [...get().historyStack, `/builder/${dashboardId}`].slice(-10),
      currentStep: draft.dataSourceId ? (draft.widgets.length > 0 ? 3 : 2) : 1,
      stepCompletion: {
        1: Boolean(draft.dataSourceId),
        2: draft.widgets.length > 0,
        3: draft.widgets.length > 0,
        4: draft.status === 'published',
        5: draft.status === 'published',
      },
      selectedWidgetIds: draft.widgets[0] ? [draft.widgets[0].id] : [],
    });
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
    }));
  },

  setWizardStep: (step) => {
    set((state) => {
      const nextCompletion = { ...state.stepCompletion };
      if (state.draft?.dataSourceId) nextCompletion[1] = true;
      if ((state.draft?.widgets.length ?? 0) > 0) nextCompletion[2] = true;
      if (step >= 4 && (state.draft?.widgets.length ?? 0) > 0) nextCompletion[3] = true;
      if (step === 5) nextCompletion[4] = true;
      return { currentStep: step, stepCompletion: nextCompletion };
    });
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
      };
    });
  },

  addWidget: (type) => {
    set((state) => {
      if (!state.draft) return state;
      const widget = createDefaultWidget(type, state.draft.dataSourceId, state.draft.widgets.length + 1);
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
      };
    });
  },

  updateWidget: (widgetId, patch) => {
    set((state) => {
      if (!state.draft) return state;
      const nextWidgets = state.draft.widgets.map((w) =>
        w.id === widgetId ? { ...w, ...patch } : w,
      );
      return { draft: { ...state.draft, widgets: nextWidgets } };
    });
  },

  removeWidget: (widgetId) => {
    set((state) => {
      if (!state.draft) return state;
      const nextWidgets = state.draft.widgets.filter((w) => w.id !== widgetId);
      return {
        draft: { ...state.draft, widgets: nextWidgets },
        selectedWidgetIds: state.selectedWidgetIds.filter((id) => id !== widgetId),
      };
    });
  },

  selectWidget: (widgetId) => {
    set({ selectedWidgetIds: widgetId ? [widgetId] : [] });
  },

  setActiveInspectorTab: (tab) => set({ activeInspectorTab: tab }),

  togglePanel: (panel) => {
    set((state) => ({
      openPanels: state.openPanels.includes(panel)
        ? state.openPanels.filter((p) => p !== panel)
        : [...state.openPanels, panel],
    }));
  },

  updateCalculatorTemp: (widgetId, patch) => {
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
      return {
        calculatorTemp: {
          ...state.calculatorTemp,
          [widgetId]: { ...existing, ...patch, updatedAt: Date.now() },
        },
      };
    });
  },

  setScratchNotes: (notes) => set({ scratchNotes: notes }),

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
        dashboards: state.dashboards.map((d) => (d.id === dashboard.id ? dashboard : d)),
      }));
    } catch (err) {
      set({ loading: false, error: err instanceof Error ? err.message : 'Save failed' });
    }
  },

  publishDraftToServer: async () => {
    const { token, draft } = get();
    if (!token || !draft) return;
    set({ loading: true, error: null });
    try {
      await apiClient.updateDashboard(token, draft.dashboardId, {
        title: draft.title,
        description: draft.description,
        dataSourceId: draft.dataSourceId,
        widgets: draft.widgets,
      });
      const { dashboard } = await apiClient.publishDashboard(token, draft.dashboardId);
      set((state) => ({
        loading: false,
        draft: recordToDraft(dashboard),
        stepCompletion: { ...state.stepCompletion, 5: true },
        dashboards: state.dashboards.map((d) => (d.id === dashboard.id ? dashboard : d)),
      }));
    } catch (err) {
      set({ loading: false, error: err instanceof Error ? err.message : 'Publish failed' });
    }
  },

  clearError: () => set({ error: null }),
}));
