import { useEffect, useRef } from 'react';
import { saveLocalSnapshot, writeCrashMirrorSync } from '../storage/localStore';
import { useAppStore } from '../store/useAppStore';
import { syncEngine } from '../sync/syncEngine';
import { tabSync } from '../sync/tabSync';

export function useSessionCapture(): void {
  const user = useAppStore((s) => s.user);
  const draft = useAppStore((s) => s.draft);
  const token = useAppStore((s) => s.token);
  const currentStep = useAppStore((s) => s.currentStep);
  const selectedWidgetIds = useAppStore((s) => s.selectedWidgetIds);
  const activeInspectorTab = useAppStore((s) => s.activeInspectorTab);
  const openPanels = useAppStore((s) => s.openPanels);
  const calculatorTemp = useAppStore((s) => s.calculatorTemp);
  const scratchNotes = useAppStore((s) => s.scratchNotes);
  const activeRoute = useAppStore((s) => s.activeRoute);
  const revision = useAppStore((s) => s.revision);
  const simulatedOffline = useAppStore((s) => s.simulatedOffline);
  const setLastSnapshot = useAppStore((s) => s.setLastSnapshot);

  const timerRef = useRef<number | null>(null);

  const persistNow = () => {
    const snapshot = useAppStore.getState().buildCurrentSnapshot();
    if (!snapshot) return;
    snapshot.meta.lastActiveAt = Date.now();
    setLastSnapshot(snapshot);
    void saveLocalSnapshot(snapshot);
    void syncEngine.pushSnapshot(snapshot);
    tabSync.broadcastState(snapshot);
  };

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
      } else if (document.visibilityState === 'visible') {
        void useAppStore.getState().refreshUserRole();
      }
    };

    const onBeforeUnload = () => {
      const snapshot = useAppStore.getState().buildCurrentSnapshot();
      if (!snapshot) return;
      snapshot.meta.lastActiveAt = Date.now();
      writeCrashMirrorSync(snapshot);
      void saveLocalSnapshot(snapshot);
      if (token && !simulatedOffline && navigator.onLine) {
        const blob = new Blob([JSON.stringify({ token, snapshot })], {
          type: 'application/json',
        });
        navigator.sendBeacon('/api/sync/snapshot/beacon', blob);
      }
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
  }, [user?.id, draft?.dashboardId, token, simulatedOffline]);
}
