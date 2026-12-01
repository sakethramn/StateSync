import { useEffect, useRef } from 'react';
import {
  CURRENT_SCHEMA_VERSION,
  ROLE_CAPABILITIES,
  type SessionState,
} from '@statesync/shared';
import { saveLocalSnapshot, writeCrashMirrorSync } from '../storage/localStore';
import { useAppStore } from '../store/useAppStore';

export function buildCurrentSessionState(): SessionState | null {
  const s = useAppStore.getState();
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
}

export function useSessionCapture(): void {
  const user = useAppStore((s) => s.user);
  const draft = useAppStore((s) => s.draft);
  const currentStep = useAppStore((s) => s.currentStep);
  const selectedWidgetIds = useAppStore((s) => s.selectedWidgetIds);
  const activeInspectorTab = useAppStore((s) => s.activeInspectorTab);
  const openPanels = useAppStore((s) => s.openPanels);
  const calculatorTemp = useAppStore((s) => s.calculatorTemp);
  const scratchNotes = useAppStore((s) => s.scratchNotes);
  const activeRoute = useAppStore((s) => s.activeRoute);
  const revision = useAppStore((s) => s.revision);
  const setLastSnapshot = useAppStore((s) => s.setLastSnapshot);

  const timerRef = useRef<number | null>(null);

  const persistNow = () => {
    const snapshot = buildCurrentSessionState();
    if (!snapshot) return;
    snapshot.meta.lastActiveAt = Date.now();
    setLastSnapshot(snapshot);
    void saveLocalSnapshot(snapshot);
  };

  // Debounced capture on state changes
  useEffect(() => {
    if (!user || !draft) return;
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      persistNow();
    }, 350);

    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    user,
    draft,
    currentStep,
    selectedWidgetIds,
    activeInspectorTab,
    openPanels,
    calculatorTemp,
    scratchNotes,
    activeRoute,
    revision,
  ]);

  // Capture scroll position with debounce, and flush on visibilitychange + beforeunload
  useEffect(() => {
    if (!user || !draft) return;

    let scrollTimer: number | null = null;
    const onScroll = () => {
      if (scrollTimer) window.clearTimeout(scrollTimer);
      scrollTimer = window.setTimeout(() => {
        persistNow();
      }, 300);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        persistNow();
      }
    };

    const onBeforeUnload = () => {
      const snapshot = buildCurrentSessionState();
      if (!snapshot) return;
      snapshot.meta.lastActiveAt = Date.now();
      writeCrashMirrorSync(snapshot);
      void saveLocalSnapshot(snapshot);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('beforeunload', onBeforeUnload);

    return () => {
      if (scrollTimer) window.clearTimeout(scrollTimer);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, draft?.dashboardId]);
}
