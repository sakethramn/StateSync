import { useEffect, useState } from 'react';
import { hasCapability } from '@statesync/shared';
import {
  Bug,
  FolderKanban,
  GitMerge,
  Layers,
  LogOut,
  MonitorSmartphone,
  Plus,
  RefreshCw,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { ConflictModal } from './components/ConflictModal';
import { DeveloperPanel } from './components/DeveloperPanel';
import { LoginView } from './components/LoginView';
import { ResumeModal } from './components/ResumeModal';
import { TwoDeviceDemo } from './components/TwoDeviceDemo';
import { WizardBuilder } from './components/WizardBuilder';
import { useSessionCapture } from './hooks/useSessionCapture';
import { useAppStore } from './store/useAppStore';
import { syncEngine } from './sync/syncEngine';
import { tabSync } from './sync/tabSync';

export function App() {
  const user = useAppStore((s) => s.user);
  const dashboards = useAppStore((s) => s.dashboards);
  const activeRoute = useAppStore((s) => s.activeRoute);
  const deviceId = useAppStore((s) => s.deviceId);
  const deviceLabel = useAppStore((s) => s.deviceLabel);
  const resumeCandidate = useAppStore((s) => s.resumeCandidate);
  const resumeWarning = useAppStore((s) => s.resumeWarning);
  const staleThresholdHours = useAppStore((s) => s.staleThresholdHours);
  const permissionNotice = useAppStore((s) => s.permissionNotice);
  const syncStatus = useAppStore((s) => s.syncStatus);
  const simulatedOffline = useAppStore((s) => s.simulatedOffline);
  const pendingOpCount = useAppStore((s) => s.pendingOpCount);
  const conflicts = useAppStore((s) => s.conflicts);
  const conflictModalOpen = useAppStore((s) => s.conflictModalOpen);
  const error = useAppStore((s) => s.error);

  const initializeAuth = useAppStore((s) => s.initializeAuth);
  const logout = useAppStore((s) => s.logout);
  const openDashboard = useAppStore((s) => s.openDashboard);
  const createNewDashboard = useAppStore((s) => s.createNewDashboard);
  const setActiveRoute = useAppStore((s) => s.setActiveRoute);
  const applySessionSnapshot = useAppStore((s) => s.applySessionSnapshot);
  const discardResumeCandidate = useAppStore((s) => s.discardResumeCandidate);
  const setSimulatedOffline = useAppStore((s) => s.setSimulatedOffline);
  const resolveConflict = useAppStore((s) => s.resolveConflict);
  const setConflictModalOpen = useAppStore((s) => s.setConflictModalOpen);
  const clearError = useAppStore((s) => s.clearError);
  const clearPermissionNotice = useAppStore((s) => s.clearPermissionNotice);

  const [devPanelOpen, setDevPanelOpen] = useState(false);

  useSessionCapture();

  useEffect(() => {
    void initializeAuth();
  }, [initializeAuth]);

  useEffect(() => {
    tabSync.start(
      (snap) => useAppStore.getState().applyTabMirrorState(snap),
      () => void useAppStore.getState().logout(),
    );
    return () => tabSync.stop();
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      const state = useAppStore.getState();
      if (!state.simulatedOffline && state.token && state.user) {
        syncEngine.connect(state.token, state.user.id, state.deviceId);
        void syncEngine.flushQueue();
        const snap = state.buildCurrentSnapshot();
        if (snap) void syncEngine.pushSnapshot(snap);
      }
    };
    const handleOffline = () => {
      syncEngine.disconnect();
      useAppStore.getState().setSyncStatus('offline');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!user) {
    return <LoginView />;
  }

  const canEdit = hasCapability(user.role, 'dashboard:edit');
  const openConflicts = conflicts.filter((c) => !c.resolved);

  return (
    <div>
      <header className="topbar">
        <div className="topbar-brand">
          <Layers size={20} color="#60a5fa" />
          <span>StateSync Web</span>
          <span className="badge badge-blue">{deviceLabel}</span>
        </div>

        <div className="topbar-actions">
          <span
            className={`badge ${
              syncStatus === 'online'
                ? 'badge-green'
                : syncStatus === 'offline'
                  ? 'badge-amber'
                  : syncStatus === 'conflict'
                    ? 'badge-red'
                    : 'badge-blue'
            }`}
            data-testid="sync-status-badge"
          >
            {syncStatus === 'offline' ? (
              <WifiOff size={13} />
            ) : syncStatus === 'syncing' ? (
              <RefreshCw size={13} />
            ) : (
              <Wifi size={13} />
            )}
            {syncStatus.toUpperCase()}
            {pendingOpCount > 0 ? ` (${pendingOpCount} queued)` : ''}
          </span>
          <button
            type="button"
            className={`btn btn-sm ${simulatedOffline ? 'btn-danger' : ''}`}
            onClick={() => setSimulatedOffline(!simulatedOffline)}
            data-testid="simulate-offline-toggle"
          >
            {simulatedOffline ? 'Go Online' : 'Simulate Offline'}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setActiveRoute('list')}
          >
            <FolderKanban size={14} /> Dashboards
          </button>
          <button
            type="button"
            className={`btn btn-sm ${activeRoute === 'demo' ? 'btn-primary' : ''}`}
            onClick={() => setActiveRoute('demo')}
            data-testid="nav-two-device-demo"
          >
            <MonitorSmartphone size={14} /> Two-Device Demo
          </button>
          <button
            type="button"
            className={`btn btn-sm ${devPanelOpen ? 'btn-primary' : ''}`}
            onClick={() => setDevPanelOpen((v) => !v)}
            data-testid="toggle-dev-panel"
          >
            <Bug size={14} /> Dev Panel
          </button>
          <span className="badge badge-slate">
            {user.name} · {user.role}
          </span>
          <button type="button" className="btn btn-sm" onClick={() => void logout()}>
            <LogOut size={14} /> Sign Out
          </button>
        </div>
      </header>

      <main className="app-container">
        {openConflicts.length > 0 && (
          <div className="alert-banner alert-danger" role="alert" data-testid="conflict-banner">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <GitMerge size={16} />
              <span>
                <strong>{openConflicts.length} sync conflict(s)</strong> require your review.
              </span>
            </div>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => setConflictModalOpen(true)}
              data-testid="open-conflict-modal-btn"
            >
              Resolve Conflicts
            </button>
          </div>
        )}

        {permissionNotice && (
          <div className="alert-banner alert-warning" role="status" data-testid="permission-notice">
            <span>{permissionNotice}</span>
            <button type="button" className="btn btn-sm" onClick={clearPermissionNotice}>
              Dismiss
            </button>
          </div>
        )}

        {error && (
          <div className="alert-banner alert-danger" role="alert">
            <span>{error}</span>
            <button type="button" className="btn btn-sm" onClick={clearError}>
              Dismiss
            </button>
          </div>
        )}

        {conflictModalOpen && openConflicts.length > 0 && (
          <ConflictModal
            conflicts={conflicts}
            onResolve={resolveConflict}
            onClose={() => setConflictModalOpen(false)}
          />
        )}

        {resumeCandidate && (
          <ResumeModal
            snapshot={resumeCandidate}
            warning={resumeWarning}
            staleThresholdHours={staleThresholdHours}
            currentDeviceId={deviceId}
            onResume={(snap) => applySessionSnapshot(snap)}
            onDiscard={(snap) => void discardResumeCandidate(snap)}
          />
        )}

        {activeRoute === 'list' && (
          <section>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 16,
              }}
            >
              <div>
                <h1 style={{ margin: 0, fontSize: '1.35rem' }}>Your Dashboards</h1>
                <p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                  Open a dashboard to enter the 5-step resumable builder workflow.
                </p>
              </div>
              {canEdit && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void createNewDashboard()}
                  data-testid="new-dashboard-btn"
                >
                  <Plus size={16} /> New Dashboard
                </button>
              )}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
                gap: 14,
              }}
            >
              {dashboards.map((dash) => (
                <article key={dash.id} className="card" style={{ padding: 18 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <h2 style={{ margin: 0, fontSize: '1.05rem' }}>{dash.title}</h2>
                    <span
                      className={`badge ${dash.status === 'published' ? 'badge-green' : 'badge-amber'}`}
                    >
                      {dash.status}
                    </span>
                  </div>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', minHeight: 38 }}>
                    {dash.description || 'No description'}
                  </p>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: 12,
                    }}
                  >
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {dash.widgets.length} widgets · v{dash.publishedVersion}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => openDashboard(dash.id)}
                      data-testid={`open-dash-${dash.id}`}
                    >
                      Open Builder
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {activeRoute === 'builder' && <WizardBuilder />}
        {activeRoute === 'demo' && <TwoDeviceDemo />}
      </main>

      <DeveloperPanel open={devPanelOpen} onClose={() => setDevPanelOpen(false)} />
    </div>
  );
}
