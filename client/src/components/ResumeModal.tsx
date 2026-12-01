import { useState } from 'react';
import {
  WIZARD_STEPS,
  formatRelativeTime,
  isSnapshotStale,
  type SessionState,
} from '@statesync/shared';
import { AlertTriangle, Clock, Laptop, RotateCcw, Trash2 } from 'lucide-react';

interface ResumeModalProps {
  snapshot: SessionState;
  warning?: string;
  staleThresholdHours: number;
  currentDeviceId: string;
  onResume: (snapshot: SessionState) => void;
  onDiscard: (snapshot: SessionState) => void;
}

export function ResumeModal({
  snapshot,
  warning,
  staleThresholdHours,
  currentDeviceId,
  onResume,
  onDiscard,
}: ResumeModalProps) {
  const stale = isSnapshotStale(snapshot, staleThresholdHours);
  const [confirmStale, setConfirmStale] = useState(false);

  const stepMeta = WIZARD_STEPS.find((s) => s.step === snapshot.workflow.currentStep);
  const isCrossDevice = snapshot.meta.deviceId !== currentDeviceId;
  const calcCount = Object.keys(snapshot.temp.calculatorInputs).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="resume-modal-title"
      data-testid="resume-modal"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        background: 'rgba(15, 23, 42, 0.55)',
        display: 'grid',
        placeItems: 'center',
        padding: 20,
      }}
    >
      <div className="card" style={{ maxWidth: 540, width: '100%', padding: 24, boxShadow: 'var(--shadow-md)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
          <RotateCcw size={22} color="#2563eb" />
          <h2 id="resume-modal-title" style={{ margin: 0, fontSize: '1.2rem' }}>
            {isCrossDevice ? 'Resume From Another Device' : 'Resume Unfinished Work'}
          </h2>
        </div>

        <p style={{ margin: '0 0 14px', fontSize: '0.95rem' }}>
          You were editing <strong>“{snapshot.draft.title}”</strong>, at{' '}
          <strong>
            Step {snapshot.workflow.currentStep} ({stepMeta?.label ?? 'Builder'})
          </strong>
          , with <strong>{snapshot.meta.unsavedChangeCount} unsaved changes</strong>.
        </p>

        <div
          style={{
            background: 'var(--surface-alt)',
            border: '1px solid var(--border)',
            borderRadius: 8,
            padding: 12,
            fontSize: '0.84rem',
            display: 'grid',
            gap: 6,
            marginBottom: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Laptop size={15} color="#475569" />
            <span>
              Device: <strong>{snapshot.meta.deviceLabel}</strong> (<code>{snapshot.meta.deviceId}</code>)
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Clock size={15} color="#475569" />
            <span>
              Last active: <strong>{formatRelativeTime(snapshot.meta.lastActiveAt)}</strong> (
              {new Date(snapshot.meta.lastActiveAt).toLocaleString()})
            </span>
          </div>
          <div>
            Widgets: <strong>{snapshot.draft.widgets.length}</strong> · Selected:{' '}
            <strong>{snapshot.selection.selectedWidgetIds.length}</strong> · Temp calculations:{' '}
            <strong>{calcCount}</strong> · Scroll Y: <strong>{snapshot.ui.scrollY}px</strong>
          </div>
        </div>

        {warning && (
          <div className="alert-banner alert-info" style={{ marginBottom: 12 }}>
            <span>{warning}</span>
          </div>
        )}

        {stale && (
          <div className="alert-banner alert-warning" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
              <AlertTriangle size={16} />
              <span>
                Stale session detected (inactive for more than {staleThresholdHours} hours)
              </span>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.85rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={confirmStale}
                onChange={(e) => setConfirmStale(e.target.checked)}
                data-testid="confirm-stale-checkbox"
              />
              <span>Confirm restoring this older session snapshot</span>
            </label>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 14 }}>
          <button
            type="button"
            className="btn"
            onClick={() => onDiscard(snapshot)}
            data-testid="discard-resume-btn"
          >
            <Trash2 size={15} /> Start Fresh
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={stale && !confirmStale}
            onClick={() => onResume(snapshot)}
            data-testid="confirm-resume-btn"
          >
            <RotateCcw size={15} /> Resume Exact State
          </button>
        </div>
      </div>
    </div>
  );
}
