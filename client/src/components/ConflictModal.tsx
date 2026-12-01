import { useState } from 'react';
import type { ConflictItem } from '@statesync/shared';
import { AlertOctagon, Check, GitMerge } from 'lucide-react';

interface ConflictModalProps {
  conflicts: ConflictItem[];
  onResolve: (conflictId: string, choice: 'local' | 'remote' | 'custom', customValue?: unknown) => void;
  onClose: () => void;
}

function formatPreview(value: unknown): string {
  if (typeof value === 'string') return value || '(empty string)';
  if (value === null || value === undefined) return '(none)';
  return JSON.stringify(value, null, 2);
}

function friendlyFieldLabel(fieldPath: string): string {
  if (fieldPath === 'draft.title') return 'Dashboard Title';
  if (fieldPath === 'draft.description') return 'Dashboard Description';
  if (fieldPath === 'draft.dataSourceId') return 'Data Source';
  if (fieldPath === 'temp.scratchNotes') return 'Temporary Scratch Notes';
  if (fieldPath.startsWith('draft.widget.')) return `Widget (${fieldPath.slice(13)})`;
  if (fieldPath.startsWith('temp.calculator.')) return `Calculator Temp (${fieldPath.slice(16)})`;
  return fieldPath;
}

export function ConflictModal({ conflicts, onResolve, onClose }: ConflictModalProps) {
  const openConflicts = conflicts.filter((c) => !c.resolved);
  const current = openConflicts[0];
  const isStringField =
    current && typeof current.localValue === 'string' && typeof current.remoteValue === 'string';
  const [customDraft, setCustomDraft] = useState<string>(
    isStringField ? `${String(current.localValue)} / ${String(current.remoteValue)}` : '',
  );

  if (!current) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="conflict-modal-title"
      data-testid="conflict-modal"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 70,
        background: 'rgba(15, 23, 42, 0.58)',
        display: 'grid',
        placeItems: 'center',
        padding: 20,
      }}
    >
      <div className="card" style={{ maxWidth: 680, width: '100%', padding: 24, boxShadow: 'var(--shadow-md)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <GitMerge size={22} color="#dc2626" />
            <h2 id="conflict-modal-title" style={{ margin: 0, fontSize: '1.15rem' }}>
              Sync Conflict Detected ({openConflicts.length} remaining)
            </h2>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            Minimize
          </button>
        </div>

        <p style={{ margin: '0 0 14px', fontSize: '0.9rem', color: 'var(--text-muted)' }}>
          Two devices modified <strong>{friendlyFieldLabel(current.fieldPath)}</strong> concurrently.
          Choose which version to keep or combine them.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 14 }}>
          <div
            className="card"
            style={{ padding: 12, borderColor: '#93c5fd', background: '#eff6ff' }}
            data-testid="conflict-local-pane"
          >
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#1d4ed8', marginBottom: 4 }}>
              YOUR VERSION ({current.localDeviceLabel}) · Lamport #{current.localLamport}
            </div>
            <pre
              style={{
                margin: 0,
                fontSize: '0.82rem',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
              }}
            >
              {formatPreview(current.localValue)}
            </pre>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              style={{ marginTop: 10 }}
              onClick={() => onResolve(current.conflictId, 'local')}
              data-testid="resolve-keep-mine"
            >
              <Check size={14} /> Keep Mine
            </button>
          </div>

          <div
            className="card"
            style={{ padding: 12, borderColor: '#fcd34d', background: '#fffbeb' }}
            data-testid="conflict-remote-pane"
          >
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#b45309', marginBottom: 4 }}>
              THEIR VERSION ({current.remoteDeviceLabel}) · Lamport #{current.remoteLamport}
            </div>
            <pre
              style={{
                margin: 0,
                fontSize: '0.82rem',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
              }}
            >
              {formatPreview(current.remoteValue)}
            </pre>
            <button
              type="button"
              className="btn btn-sm"
              style={{ marginTop: 10 }}
              onClick={() => onResolve(current.conflictId, 'remote')}
              data-testid="resolve-use-theirs"
            >
              <Check size={14} /> Use Theirs
            </button>
          </div>
        </div>

        {isStringField && (
          <div
            style={{
              padding: 12,
              background: 'var(--surface-alt)',
              borderRadius: 8,
              border: '1px solid var(--border)',
            }}
          >
            <label
              htmlFor="custom-merge-input"
              style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: 6 }}
            >
              Or Custom Merge:
            </label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                id="custom-merge-input"
                className="input"
                value={customDraft}
                onChange={(e) => setCustomDraft(e.target.value)}
                data-testid="custom-merge-input"
              />
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onResolve(current.conflictId, 'custom', customDraft)}
                data-testid="resolve-custom-merge"
              >
                <AlertOctagon size={15} /> Apply Merge
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
