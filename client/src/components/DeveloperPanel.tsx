import { useState } from 'react';
import type { Role } from '@statesync/shared';
import { Bug, Clock, RefreshCw, ShieldAlert, Trash2, X } from 'lucide-react';
import { apiClient } from '../api/client';
import { corruptLocalSnapshotForDemo, saveLocalSnapshot } from '../storage/localStore';
import { useAppStore } from '../store/useAppStore';
import { syncEngine } from '../sync/syncEngine';

interface DeveloperPanelProps {
  open: boolean;
  onClose: () => void;
}

export function DeveloperPanel({ open, onClose }: DeveloperPanelProps) {
  const user = useAppStore((s) => s.user);
  const token = useAppStore((s) => s.token);
  const deviceId = useAppStore((s) => s.deviceId);
  const deviceLabel = useAppStore((s) => s.deviceLabel);
  const syncStatus = useAppStore((s) => s.syncStatus);
  const wsConnected = useAppStore((s) => s.wsConnected);
  const simulatedOffline = useAppStore((s) => s.simulatedOffline);
  const pendingOpCount = useAppStore((s) => s.pendingOpCount);
  const recentOps = useAppStore((s) => s.recentOps);
  const conflictLog = useAppStore((s) => s.conflictLog);
  const lastSnapshot = useAppStore((s) => s.lastSnapshot);
  const staleThresholdHours = useAppStore((s) => s.staleThresholdHours);

  const setSimulatedOffline = useAppStore((s) => s.setSimulatedOffline);
  const setStaleThresholdHours = useAppStore((s) => s.setStaleThresholdHours);
  const checkResumeCandidate = useAppStore((s) => s.checkResumeCandidate);
  const refreshUserRole = useAppStore((s) => s.refreshUserRole);

  const [devTab, setDevTab] = useState<'snapshot' | 'queue' | 'conflicts' | 'simulators'>('snapshot');
  const [simMessage, setSimMessage] = useState<string | null>(null);

  if (!open || !user) return null;

  const currentSnap = useAppStore.getState().buildCurrentSnapshot() ?? lastSnapshot;

  const handleAgeSnapshot = async () => {
    if (!currentSnap) {
      setSimMessage('Open a dashboard in the builder first to age its snapshot.');
      return;
    }
    const aged = {
      ...currentSnap,
      meta: {
        ...currentSnap.meta,
        lastActiveAt: Date.now() - 72 * 60 * 60 * 1000,
        unsavedChangeCount: Math.max(1, currentSnap.meta.unsavedChangeCount),
      },
    };
    await saveLocalSnapshot(aged);
    await checkResumeCandidate(user.id);
    setSimMessage('Snapshot aged by 72 hours and Resume Modal triggered.');
  };

  const handleCorruptSnapshot = async () => {
    const docId = currentSnap?.docId ?? 'dash-q4-exec';
    await corruptLocalSnapshotForDemo(user.id, docId);
    await checkResumeCandidate(user.id);
    setSimMessage('Injected corrupted snapshot and triggered safe fallback recovery.');
  };

  const handleSimulateRole = async (role: Role) => {
    if (!token) return;
    await apiClient.simulateRole(token, role);
    await refreshUserRole();
    setSimMessage(`Server role switched to "${role}".`);
  };

  return (
    <aside
      aria-label="Developer and Demo Panel"
      data-testid="developer-panel"
      style={{
        position: 'fixed',
        right: 16,
        bottom: 16,
        width: 'min(520px, calc(100vw - 32px))',
        maxHeight: '76vh',
        zIndex: 55,
        display: 'flex',
        flexDirection: 'column',
        background: '#0f172a',
        color: '#e2e8f0',
        borderRadius: 12,
        border: '1px solid #334155',
        boxShadow: '0 16px 40px rgba(0,0,0,0.35)',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          padding: '10px 14px',
          background: '#1e293b',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: '0.9rem' }}>
          <Bug size={16} color="#60a5fa" />
          <span>StateSync Developer Panel</span>
        </div>
        <button
          type="button"
          className="btn btn-sm"
          style={{ background: '#334155', color: '#f8fafc', borderColor: '#475569' }}
          onClick={onClose}
        >
          <X size={14} />
        </button>
      </div>

      <div
        style={{
          padding: '8px 14px',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 8,
          borderBottom: '1px solid #1e293b',
          fontSize: '0.76rem',
        }}
      >
        <span>
          Status: <strong>{syncStatus.toUpperCase()}</strong>
        </span>
        <span>·</span>
        <span>
          WS: <strong>{wsConnected ? 'Connected' : 'Disconnected'}</strong>
        </span>
        <span>·</span>
        <span>
          Queue: <strong>{pendingOpCount} pending</strong>
        </span>
        <span>·</span>
        <span>
          Device: <code>{deviceLabel}</code> (<code>{deviceId}</code>)
        </span>
      </div>

      <div style={{ display: 'flex', gap: 6, padding: '8px 14px', borderBottom: '1px solid #1e293b' }}>
        {(['snapshot', 'queue', 'conflicts', 'simulators'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            className="btn btn-sm"
            style={{
              background: devTab === tab ? '#2563eb' : '#1e293b',
              color: '#f8fafc',
              borderColor: devTab === tab ? '#3b82f6' : '#334155',
            }}
            onClick={() => setDevTab(tab)}
          >
            {tab === 'snapshot'
              ? 'Snapshot JSON'
              : tab === 'queue'
                ? `Op Queue (${recentOps.length})`
                : tab === 'conflicts'
                  ? `Conflicts (${conflictLog.length})`
                  : 'Simulators'}
          </button>
        ))}
      </div>

      <div style={{ padding: 14, overflowY: 'auto', flex: 1, fontSize: '0.78rem' }}>
        {devTab === 'snapshot' && (
          <pre style={{ margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word', color: '#93c5fd' }}>
            {currentSnap
              ? JSON.stringify(currentSnap, null, 2)
              : 'Open a dashboard in the builder to inspect its live SessionState snapshot.'}
          </pre>
        )}

        {devTab === 'queue' && (
          <div style={{ display: 'grid', gap: 8 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => void syncEngine.flushQueue()}
              >
                <RefreshCw size={13} /> Flush Queue Now
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setSimulatedOffline(!simulatedOffline)}
              >
                {simulatedOffline ? 'Go Online' : 'Simulate Offline'}
              </button>
            </div>
            {recentOps.length === 0 ? (
              <p style={{ color: '#94a3b8' }}>No operations recorded yet.</p>
            ) : (
              recentOps.map((op) => (
                <div
                  key={op.opId}
                  style={{
                    padding: 8,
                    borderRadius: 6,
                    background: '#1e293b',
                    border: '1px solid #334155',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <strong>{op.fieldPath}</strong>
                    <span
                      className={`badge ${
                        op.status === 'acked'
                          ? 'badge-green'
                          : op.status === 'failed'
                            ? 'badge-red'
                            : 'badge-amber'
                      }`}
                    >
                      {op.status}
                    </span>
                  </div>
                  <div style={{ color: '#94a3b8', marginTop: 3 }}>
                    Lamport #{op.lamport} (base #{op.baseLamport}) · Key:{' '}
                    <code>{op.idempotencyKey}</code>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {devTab === 'conflicts' && (
          <div style={{ display: 'grid', gap: 8 }}>
            {conflictLog.length === 0 ? (
              <p style={{ color: '#94a3b8' }}>No conflicts detected in this session.</p>
            ) : (
              conflictLog.map((c) => (
                <div
                  key={c.conflictId}
                  style={{
                    padding: 8,
                    borderRadius: 6,
                    background: '#1e293b',
                    border: '1px solid #334155',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <strong>{c.fieldPath}</strong>
                    <span className={`badge ${c.resolved ? 'badge-green' : 'badge-red'}`}>
                      {c.resolved ? 'resolved' : 'open'}
                    </span>
                  </div>
                  <div style={{ color: '#94a3b8', marginTop: 4 }}>
                    Mine ({c.localDeviceLabel}): {JSON.stringify(c.localValue)} <br />
                    Theirs ({c.remoteDeviceLabel}): {JSON.stringify(c.remoteValue)}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {devTab === 'simulators' && (
          <div style={{ display: 'grid', gap: 10 }}>
            {simMessage && (
              <div style={{ padding: 8, borderRadius: 6, background: '#1e3a8a', color: '#dbeafe' }}>
                {simMessage}
              </div>
            )}

            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <label htmlFor="stale-threshold-input">Stale Threshold (hours):</label>
              <input
                id="stale-threshold-input"
                type="number"
                min={1}
                style={{ width: 70, padding: '3px 6px', borderRadius: 6, border: '1px solid #475569' }}
                value={staleThresholdHours}
                onChange={(e) => setStaleThresholdHours(Number(e.target.value) || 24)}
              />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => void handleAgeSnapshot()}
                data-testid="simulate-stale-btn"
              >
                <Clock size={13} /> Age Snapshot 3 Days &amp; Resume
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => void handleCorruptSnapshot()}
                data-testid="simulate-corrupt-btn"
              >
                <Trash2 size={13} /> Test Corrupted Snapshot Fallback
              </button>
            </div>

            <div>
              <div style={{ marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                <ShieldAlert size={14} color="#fbbf24" />
                <span>Simulate Server Role Change (currently: {user.role}):</span>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                {(['viewer', 'editor', 'admin'] as Role[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    className="btn btn-sm"
                    onClick={() => void handleSimulateRole(r)}
                    data-testid={`sim-role-${r}`}
                  >
                    Set {r}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
