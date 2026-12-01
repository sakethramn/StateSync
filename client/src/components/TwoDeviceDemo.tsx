import { useEffect, useRef, useState } from 'react';
import {
  CURRENT_SCHEMA_VERSION,
  ROLE_CAPABILITIES,
  WIZARD_STEPS,
  mergeRemoteOperation,
  type ConflictItem,
  type SessionState,
  type StoredServerOperation,
  type SyncOperation,
  type WizardStep,
} from '@statesync/shared';
import { GitMerge, Laptop, RefreshCw, RotateCcw, Tablet, Wifi, WifiOff } from 'lucide-react';
import { apiClient } from '../api/client';
import { useAppStore } from '../store/useAppStore';

interface SimDeviceState {
  deviceId: string;
  deviceLabel: string;
  offline: boolean;
  wsConnected: boolean;
  lamport: number;
  lastSeq: number;
  queuedOps: SyncOperation[];
  conflicts: ConflictItem[];
  session: SessionState | null;
  statusLog: string[];
}

function makeBlankDeviceSession(
  userId: string,
  role: 'viewer' | 'editor' | 'admin',
  deviceId: string,
  deviceLabel: string,
): SessionState {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    userId,
    docId: 'dash-q4-exec',
    ui: { scrollY: 0, scrollX: 0, openPanels: ['inspector'], activeTab: 'properties' },
    navigation: { route: 'builder', historyStack: ['/builder/dash-q4-exec'] },
    workflow: {
      currentStep: 2,
      stepCompletion: { 1: true, 2: true, 3: false, 4: false, 5: false },
    },
    selection: { selectedWidgetIds: [] },
    draft: {
      dashboardId: 'dash-q4-exec',
      title: 'Q4 Executive Revenue Board',
      description: 'Regional revenue, deal velocity, and forecast calculator.',
      dataSourceId: 'sales-q4',
      widgets: [],
      publishedVersion: 1,
      status: 'draft',
      lastPublishedAt: null,
    },
    temp: { calculatorInputs: {}, scratchNotes: '' },
    permissions: { role, capabilities: [...ROLE_CAPABILITIES[role]] },
    pendingActions: [],
    meta: {
      deviceId,
      deviceLabel,
      lastActiveAt: Date.now(),
      revision: 1,
      unsavedChangeCount: 0,
      lamportClock: 1,
      fieldVersions: {},
    },
  };
}

export function TwoDeviceDemo() {
  const token = useAppStore((s) => s.token);
  const user = useAppStore((s) => s.user);
  const dashboards = useAppStore((s) => s.dashboards);

  const [laptop, setLaptop] = useState<SimDeviceState | null>(null);
  const [tablet, setTablet] = useState<SimDeviceState | null>(null);

  const laptopWsRef = useRef<WebSocket | null>(null);
  const tabletWsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!user) return;
    const baseDash = dashboards.find((d) => d.id === 'dash-q4-exec') ?? dashboards[0];
    const mkInit = (deviceId: string, label: string): SimDeviceState => {
      const sess = makeBlankDeviceSession(user.id, user.role, deviceId, label);
      if (baseDash) {
        sess.docId = baseDash.id;
        sess.draft = {
          dashboardId: baseDash.id,
          title: baseDash.title,
          description: baseDash.description,
          dataSourceId: baseDash.dataSourceId,
          widgets: baseDash.widgets,
          publishedVersion: baseDash.publishedVersion,
          status: baseDash.status,
          lastPublishedAt: baseDash.lastPublishedAt,
        };
      }
      return {
        deviceId,
        deviceLabel: label,
        offline: false,
        wsConnected: false,
        lamport: 1,
        lastSeq: 0,
        queuedOps: [],
        conflicts: [],
        session: sess,
        statusLog: [`Initialized ${label}`],
      };
    };

    setLaptop(mkInit('demo-laptop-a', 'Laptop A'));
    setTablet(mkInit('demo-tablet-b', 'Tablet B'));
  }, [user, dashboards]);

  const connectDeviceWs = (
    which: 'laptop' | 'tablet',
    deviceId: string,
    setter: React.Dispatch<React.SetStateAction<SimDeviceState | null>>,
    wsRef: React.MutableRefObject<WebSocket | null>,
  ) => {
    if (!token) return;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(
      `${proto}//${window.location.host}/ws?token=${encodeURIComponent(token)}&deviceId=${encodeURIComponent(deviceId)}`,
    );
    wsRef.current = ws;

    ws.onopen = () => {
      setter((prev) =>
        prev
          ? {
              ...prev,
              wsConnected: true,
              statusLog: [`WebSocket connected (${which})`, ...prev.statusLog].slice(0, 8),
            }
          : prev,
      );
    };

    ws.onmessage = (ev) => {
      const msg = JSON.parse(String(ev.data)) as {
        type: string;
        ops?: StoredServerOperation[];
        opIds?: string[];
        latestSeq?: number;
      };
      if (
        (msg.type === 'sync:op_broadcast' || msg.type === 'sync:replay_response') &&
        Array.isArray(msg.ops)
      ) {
        setter((prev) => {
          if (!prev || !prev.session) return prev;
          let nextSess = prev.session;
          const nextConflicts = [...prev.conflicts];
          let nextSeq = prev.lastSeq;
          const logs = [...prev.statusLog];
          for (const op of msg.ops!) {
            nextSeq = Math.max(nextSeq, op.seq);
            const outcome = mergeRemoteOperation(nextSess, op);
            if (outcome.conflict) {
              nextConflicts.push(outcome.conflict);
              logs.unshift(`Conflict on ${op.fieldPath} from ${op.deviceLabel}`);
            } else if (outcome.applied) {
              nextSess = outcome.state;
              logs.unshift(`Merged ${op.fieldPath} from ${op.deviceLabel}`);
            }
          }
          return {
            ...prev,
            session: nextSess,
            lamport: nextSess.meta.lamportClock,
            lastSeq: msg.latestSeq ?? nextSeq,
            conflicts: nextConflicts,
            statusLog: logs.slice(0, 8),
          };
        });
      }
    };

    ws.onclose = () => {
      setter((prev) => (prev ? { ...prev, wsConnected: false } : prev));
      wsRef.current = null;
    };
  };

  useEffect(() => {
    if (!token || !laptop || !tablet) return;
    if (!laptop.offline) connectDeviceWs('laptop', laptop.deviceId, setLaptop, laptopWsRef);
    if (!tablet.offline) connectDeviceWs('tablet', tablet.deviceId, setTablet, tabletWsRef);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, Boolean(laptop), Boolean(tablet)]);

  useEffect(() => {
    const lRef = laptopWsRef;
    const tRef = tabletWsRef;
    return () => {
      lRef.current?.close();
      tRef.current?.close();
    };
  }, []);

  if (!user || !token || !laptop || !tablet) return null;

  const editField = async (
    which: 'laptop' | 'tablet',
    fieldPath: string,
    value: unknown,
  ) => {
    const state = which === 'laptop' ? laptop : tablet;
    const setter = which === 'laptop' ? setLaptop : setTablet;
    const wsRef = which === 'laptop' ? laptopWsRef : tabletWsRef;
    if (!state.session) return;

    const nextLamport = state.lamport + 1;
    const baseLamport = state.session.meta.fieldVersions[fieldPath]?.lamport ?? 0;
    const opId = `op-${state.deviceId}-${nextLamport}-${Math.random().toString(36).slice(2, 6)}`;
    const now = Date.now();
    const op: SyncOperation = {
      opId,
      docId: state.session.docId,
      userId: user.id,
      deviceId: state.deviceId,
      deviceLabel: state.deviceLabel,
      lamport: nextLamport,
      baseLamport,
      fieldPath,
      value,
      idempotencyKey: opId,
      timestamp: now,
    };

    const nextSess: SessionState = {
      ...state.session,
      draft: {
        ...state.session.draft,
        title: fieldPath === 'draft.title' ? String(value) : state.session.draft.title,
      },
      workflow: {
        ...state.session.workflow,
        currentStep:
          fieldPath === 'workflow.currentStep'
            ? (value as WizardStep)
            : state.session.workflow.currentStep,
      },
      temp: {
        ...state.session.temp,
        scratchNotes:
          fieldPath === 'temp.scratchNotes' ? String(value) : state.session.temp.scratchNotes,
      },
      meta: {
        ...state.session.meta,
        lastActiveAt: now,
        unsavedChangeCount: state.session.meta.unsavedChangeCount + 1,
        lamportClock: nextLamport,
        fieldVersions: {
          ...state.session.meta.fieldVersions,
          [fieldPath]: { lamport: nextLamport, deviceId: state.deviceId, updatedAt: now },
        },
      },
    };

    if (state.offline) {
      setter((prev) =>
        prev
          ? {
              ...prev,
              lamport: nextLamport,
              session: nextSess,
              queuedOps: [...prev.queuedOps, op],
              statusLog: [`Queued offline: ${fieldPath}`, ...prev.statusLog].slice(0, 8),
            }
          : prev,
      );
      return;
    }

    setter((prev) =>
      prev
        ? {
            ...prev,
            lamport: nextLamport,
            session: nextSess,
            statusLog: [`Sent ${fieldPath} (#${nextLamport})`, ...prev.statusLog].slice(0, 8),
          }
        : prev,
    );

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'sync:ops', ops: [op] }));
      wsRef.current.send(JSON.stringify({ type: 'sync:snapshot', snapshot: nextSess }));
    } else {
      await apiClient.pushSyncOps(token, [op]);
      await apiClient.saveRemoteSnapshot(token, nextSess);
    }
  };

  const toggleOffline = async (which: 'laptop' | 'tablet') => {
    const state = which === 'laptop' ? laptop : tablet;
    const setter = which === 'laptop' ? setLaptop : setTablet;
    const wsRef = which === 'laptop' ? laptopWsRef : tabletWsRef;

    if (!state.offline) {
      wsRef.current?.close();
      setter((prev) =>
        prev
          ? {
              ...prev,
              offline: true,
              wsConnected: false,
              statusLog: ['Went offline', ...prev.statusLog].slice(0, 8),
            }
          : prev,
      );
      return;
    }

    setter((prev) =>
      prev
        ? {
            ...prev,
            offline: false,
            statusLog: ['Reconnecting...', ...prev.statusLog].slice(0, 8),
          }
        : prev,
    );

    if (state.queuedOps.length > 0) {
      await apiClient.pushSyncOps(token, state.queuedOps);
      setter((prev) =>
        prev
          ? {
              ...prev,
              queuedOps: [],
              statusLog: [`Replayed ${state.queuedOps.length} queued op(s)`, ...prev.statusLog].slice(0, 8),
            }
          : prev,
      );
    }
    if (state.session) {
      await apiClient.saveRemoteSnapshot(token, state.session);
    }
    connectDeviceWs(which, state.deviceId, setter, wsRef);
  };

  const resumeFromServerOnTablet = async () => {
    const { snapshot } = await apiClient.fetchLatestRemoteSnapshot(token);
    if (!snapshot) return;
    setTablet((prev) =>
      prev
        ? {
            ...prev,
            session: {
              ...snapshot,
              meta: { ...snapshot.meta },
            },
            lamport: snapshot.meta.lamportClock,
            statusLog: [
              `Resumed "${snapshot.draft.title}" from ${snapshot.meta.deviceLabel} (Step ${snapshot.workflow.currentStep})`,
              ...prev.statusLog,
            ].slice(0, 8),
          }
        : prev,
    );
  };

  const resolveDemoConflict = async (
    which: 'laptop' | 'tablet',
    conflictId: string,
    choice: 'local' | 'remote',
  ) => {
    const state = which === 'laptop' ? laptop : tablet;
    const setter = which === 'laptop' ? setLaptop : setTablet;
    const conf = state.conflicts.find((c) => c.conflictId === conflictId);
    if (!conf) return;
    const val = choice === 'local' ? conf.localValue : conf.remoteValue;
    setter((prev) =>
      prev
        ? {
            ...prev,
            conflicts: prev.conflicts.filter((c) => c.conflictId !== conflictId),
          }
        : prev,
    );
    await editField(which, conf.fieldPath, val);
  };

  const renderPane = (which: 'laptop' | 'tablet', state: SimDeviceState) => {
    const Icon = which === 'laptop' ? Laptop : Tablet;
    const sess = state.session!;
    const stepMeta = WIZARD_STEPS.find((s) => s.step === sess.workflow.currentStep);

    return (
      <div className="card" style={{ padding: 16 }} data-testid={`demo-pane-${which}`}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Icon size={20} color="#2563eb" />
            <strong>{state.deviceLabel}</strong>
            <span className={`badge ${state.offline ? 'badge-amber' : 'badge-green'}`}>
              {state.offline ? <WifiOff size={12} /> : <Wifi size={12} />}
              {state.offline ? `OFFLINE (${state.queuedOps.length} queued)` : 'ONLINE'}
            </span>
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            {which === 'tablet' && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => void resumeFromServerOnTablet()}
                data-testid="demo-tablet-resume"
              >
                <RotateCcw size={13} /> Resume Latest
              </button>
            )}
            <button
              type="button"
              className={`btn btn-sm ${state.offline ? 'btn-primary' : ''}`}
              onClick={() => void toggleOffline(which)}
              data-testid={`demo-offline-${which}`}
            >
              {state.offline ? 'Reconnect' : 'Go Offline'}
            </button>
          </div>
        </div>

        <div className="field-group">
          <label htmlFor={`demo-title-${which}`}>Dashboard Title</label>
          <input
            id={`demo-title-${which}`}
            className="input"
            value={sess.draft.title}
            onChange={(e) => void editField(which, 'draft.title', e.target.value)}
          />
        </div>

        <div className="field-group">
          <label htmlFor={`demo-step-${which}`}>
            Wizard Step (Currently: {stepMeta?.label})
          </label>
          <select
            id={`demo-step-${which}`}
            className="input"
            value={sess.workflow.currentStep}
            onChange={(e) => void editField(which, 'workflow.currentStep', Number(e.target.value))}
          >
            {WIZARD_STEPS.map((s) => (
              <option key={s.step} value={s.step}>
                Step {s.step}: {s.label}
              </option>
            ))}
          </select>
        </div>

        <div className="field-group">
          <label htmlFor={`demo-notes-${which}`}>Temporary Scratch Notes</label>
          <input
            id={`demo-notes-${which}`}
            className="input"
            value={sess.temp.scratchNotes}
            onChange={(e) => void editField(which, 'temp.scratchNotes', e.target.value)}
          />
        </div>

        {state.conflicts.map((c) => (
          <div key={c.conflictId} className="alert-banner alert-danger" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
              <GitMerge size={15} /> Conflict on <code>{c.fieldPath}</code>
            </div>
            <div style={{ fontSize: '0.8rem' }}>
              Mine: <strong>{String(c.localValue)}</strong> vs Theirs:{' '}
              <strong>{String(c.remoteValue)}</strong>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => void resolveDemoConflict(which, c.conflictId, 'local')}
              >
                Keep Mine
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => void resolveDemoConflict(which, c.conflictId, 'remote')}
              >
                Use Theirs
              </button>
            </div>
          </div>
        ))}

        <div
          style={{
            background: 'var(--surface-alt)',
            border: '1px solid var(--border)',
            borderRadius: 8,
            padding: 10,
            fontSize: '0.78rem',
          }}
        >
          <div style={{ fontWeight: 600, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
            <RefreshCw size={12} /> Sync Activity (Lamport #{state.lamport})
          </div>
          <ul style={{ margin: 0, paddingLeft: 16 }}>
            {state.statusLog.map((entry, i) => (
              <li key={i}>{entry}</li>
            ))}
          </ul>
        </div>
      </div>
    );
  };

  return (
    <section aria-label="Two-Device Live Sync Demo">
      <div style={{ marginBottom: 16 }}>
        <h1 style={{ margin: 0, fontSize: '1.35rem' }}>Two-Device Live Sync &amp; Conflict Demo</h1>
        <p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
          Side-by-side live simulation of Laptop A and Tablet B connected over real WebSockets and
          SQLite operation logs. Try taking Laptop A offline, editing both devices, then
          reconnecting.
        </p>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          gap: 16,
        }}
      >
        {renderPane('laptop', laptop)}
        {renderPane('tablet', tablet)}
      </div>
    </section>
  );
}
