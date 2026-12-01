import {
  DATA_SOURCES,
  WIZARD_STEPS,
  getDataSourceById,
  hasCapability,
  type CalculatorTempState,
  type WidgetConfig,
  type WidgetType,
  type WizardStep,
} from '@statesync/shared';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Database,
  Lock,
  Plus,
  Rocket,
  Save,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { WidgetRenderer } from './WidgetRenderer';

export function WizardBuilder() {
  const user = useAppStore((s) => s.user);
  const draft = useAppStore((s) => s.draft);
  const currentStep = useAppStore((s) => s.currentStep);
  const stepCompletion = useAppStore((s) => s.stepCompletion);
  const selectedWidgetIds = useAppStore((s) => s.selectedWidgetIds);
  const activeInspectorTab = useAppStore((s) => s.activeInspectorTab);
  const calculatorTemp = useAppStore((s) => s.calculatorTemp);
  const scratchNotes = useAppStore((s) => s.scratchNotes);
  const pendingActions = useAppStore((s) => s.pendingActions);
  const lastPublishNote = useAppStore((s) => s.lastPublishNote);
  const loading = useAppStore((s) => s.loading);

  const setActiveRoute = useAppStore((s) => s.setActiveRoute);
  const setWizardStep = useAppStore((s) => s.setWizardStep);
  const updateDraftFields = useAppStore((s) => s.updateDraftFields);
  const addWidget = useAppStore((s) => s.addWidget);
  const updateWidget = useAppStore((s) => s.updateWidget);
  const removeWidget = useAppStore((s) => s.removeWidget);
  const selectWidget = useAppStore((s) => s.selectWidget);
  const setActiveInspectorTab = useAppStore((s) => s.setActiveInspectorTab);
  const updateCalculatorTemp = useAppStore((s) => s.updateCalculatorTemp);
  const setScratchNotes = useAppStore((s) => s.setScratchNotes);
  const saveDraftToServer = useAppStore((s) => s.saveDraftToServer);
  const publishDraftToServer = useAppStore((s) => s.publishDraftToServer);

  if (!draft || !user) return null;

  const canEdit = hasCapability(user.role, 'dashboard:edit');
  const canPublish = hasCapability(user.role, 'dashboard:publish');
  const readOnly = !canEdit;
  const selectedWidget = draft.widgets.find((w) => selectedWidgetIds.includes(w.id)) ?? null;
  const ds = getDataSourceById(draft.dataSourceId);
  const activePublishAction = pendingActions.find(
    (a) => a.type === 'publish' && a.dashboardId === draft.dashboardId && a.status !== 'completed',
  );

  return (
    <section aria-label="Dashboard Builder">
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          marginBottom: 14,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-sm" onClick={() => setActiveRoute('list')}>
            <ArrowLeft size={15} /> Dashboards
          </button>
          <div>
            <input
              aria-label="Dashboard title"
              className="input"
              style={{
                fontWeight: 700,
                fontSize: '1.05rem',
                padding: '4px 10px',
                width: 'min(360px, 70vw)',
              }}
              value={draft.title}
              disabled={readOnly}
              onChange={(e) => updateDraftFields({ title: e.target.value })}
            />
          </div>
          <span className={`badge ${draft.status === 'published' ? 'badge-green' : 'badge-amber'}`}>
            {draft.status} v{draft.publishedVersion}
          </span>
          {readOnly && (
            <span className="badge badge-red">
              <Lock size={12} /> Read-only ({user.role})
            </span>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="btn btn-sm"
            disabled={readOnly || loading}
            onClick={() => void saveDraftToServer()}
          >
            <Save size={14} /> Save Snapshot
          </button>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            disabled={!canPublish || loading}
            onClick={() => setWizardStep(5)}
          >
            <Rocket size={14} /> Go to Publish
          </button>
        </div>
      </div>

      {/* 5-step wizard header */}
      <nav className="wizard-stepper" aria-label="Dashboard builder workflow steps">
        {WIZARD_STEPS.map((meta) => {
          const active = currentStep === meta.step;
          const done = stepCompletion[meta.step];
          return (
            <button
              key={meta.step}
              type="button"
              className={`wizard-step-btn ${active ? 'active' : ''} ${done ? 'completed' : ''}`}
              onClick={() => setWizardStep(meta.step as WizardStep)}
              data-testid={`wizard-step-${meta.step}`}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary)' }}>
                  Step {meta.step}
                </span>
                {done && <CheckCircle2 size={14} color="#059669" />}
              </div>
              <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{meta.shortLabel}</div>
            </button>
          );
        })}
      </nav>

      <div className="builder-grid">
        {/* Main workspace */}
        <div className="card" style={{ padding: 18 }}>
          {currentStep === 1 && (
            <div>
              <h2 style={{ marginTop: 0, fontSize: '1.1rem' }}>1. Choose Data Source</h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                Select the dataset your widgets will query and aggregate.
              </p>
              <div style={{ display: 'grid', gap: 12 }}>
                {DATA_SOURCES.map((source) => {
                  const chosen = draft.dataSourceId === source.id;
                  return (
                    <div
                      key={source.id}
                      className="card"
                      style={{
                        padding: 14,
                        borderColor: chosen ? 'var(--primary)' : 'var(--border)',
                        background: chosen ? 'var(--primary-soft)' : 'var(--surface)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 12,
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <Database size={16} color="#2563eb" />
                          <strong>{source.name}</strong>
                          <span className="badge badge-slate">{source.category}</span>
                        </div>
                        <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                          {source.description} ({source.rows.length} rows, {source.columns.length} columns)
                        </p>
                      </div>
                      <button
                        type="button"
                        className={`btn btn-sm ${chosen ? 'btn-primary' : ''}`}
                        disabled={readOnly}
                        onClick={() => updateDraftFields({ dataSourceId: source.id })}
                        data-testid={`select-ds-${source.id}`}
                      >
                        {chosen ? 'Selected' : 'Use Source'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {currentStep === 2 && (
            <div>
              <h2 style={{ marginTop: 0, fontSize: '1.1rem' }}>2. Add Widgets</h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                Add Chart, KPI Card, Table, or Calculator/Aggregation widgets to your canvas.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
                {(['chart', 'kpi', 'table', 'calculator'] as WidgetType[]).map((wt) => (
                  <button
                    key={wt}
                    type="button"
                    className="btn"
                    disabled={readOnly}
                    onClick={() => addWidget(wt)}
                    data-testid={`add-widget-${wt}`}
                  >
                    <Plus size={15} /> Add {wt.toUpperCase()}
                  </button>
                ))}
              </div>
              <WidgetCanvas
                widgets={draft.widgets}
                dataSourceId={draft.dataSourceId}
                selectedWidgetIds={selectedWidgetIds}
                readOnly={readOnly}
                calculatorTemp={calculatorTemp}
                onSelect={selectWidget}
                onRemove={removeWidget}
                onUpdateCalcTemp={updateCalculatorTemp}
              />
            </div>
          )}

          {currentStep === 3 && (
            <div>
              <h2 style={{ marginTop: 0, fontSize: '1.1rem' }}>3. Configure Widgets</h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                Click any widget to edit its properties in the inspector, or test temporary
                calculator inputs right on the card.
              </p>
              <WidgetCanvas
                widgets={draft.widgets}
                dataSourceId={draft.dataSourceId}
                selectedWidgetIds={selectedWidgetIds}
                readOnly={readOnly}
                calculatorTemp={calculatorTemp}
                onSelect={selectWidget}
                onRemove={removeWidget}
                onUpdateCalcTemp={updateCalculatorTemp}
              />
            </div>
          )}

          {currentStep === 4 && (
            <div>
              <h2 style={{ marginTop: 0, fontSize: '1.1rem' }}>4. Review Dashboard</h2>
              <div className="field-group">
                <label htmlFor="dash-desc">Dashboard Description</label>
                <textarea
                  id="dash-desc"
                  className="input"
                  rows={2}
                  disabled={readOnly}
                  value={draft.description}
                  onChange={(e) => updateDraftFields({ description: e.target.value })}
                />
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
                <span className="badge badge-blue">Data Source: {ds?.name ?? 'None'}</span>
                <span className="badge badge-slate">Widgets: {draft.widgets.length}</span>
                <span className="badge badge-slate">
                  Temp Calculations: {Object.keys(calculatorTemp).length}
                </span>
              </div>
              <WidgetCanvas
                widgets={draft.widgets}
                dataSourceId={draft.dataSourceId}
                selectedWidgetIds={selectedWidgetIds}
                readOnly={readOnly}
                calculatorTemp={calculatorTemp}
                onSelect={selectWidget}
                onRemove={removeWidget}
                onUpdateCalcTemp={updateCalculatorTemp}
              />
            </div>
          )}

          {currentStep === 5 && (
            <div>
              <h2 style={{ marginTop: 0, fontSize: '1.1rem' }}>5. Publish Dashboard</h2>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                Publishing validates your data source, prepares a snapshot, and commits the new
                live version using an idempotency key so interrupted publishes can safely resume or
                retry without duplicating versions.
              </p>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                  gap: 8,
                  marginBottom: 14,
                }}
              >
                {(['validating', 'preparing', 'publishing', 'completed'] as const).map((stg) => {
                  const isActive = activePublishAction?.stage === stg;
                  const isDone =
                    draft.status === 'published' &&
                    !activePublishAction &&
                    (stg === 'completed' || stg === 'validating' || stg === 'preparing' || stg === 'publishing');
                  return (
                    <div
                      key={stg}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 8,
                        border: `1px solid ${isActive ? 'var(--warning)' : isDone ? '#a7f3d0' : 'var(--border)'}`,
                        background: isActive
                          ? 'var(--warning-soft)'
                          : isDone
                            ? 'var(--success-soft)'
                            : 'var(--surface-alt)',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        textTransform: 'capitalize',
                      }}
                    >
                      {stg}
                    </div>
                  );
                })}
              </div>

              {activePublishAction && (
                <div className="alert-banner alert-warning" data-testid="interrupted-publish-banner">
                  <div>
                    <strong>Publish paused at “{activePublishAction.stage}” stage</strong>
                    <div style={{ fontSize: '0.8rem' }}>
                      Idempotency key: <code>{activePublishAction.idempotencyKey}</code> · Attempts:{' '}
                      {activePublishAction.attempts}
                    </div>
                  </div>
                </div>
              )}

              {lastPublishNote && (
                <div className="alert-banner alert-info" data-testid="publish-note">
                  <span>{lastPublishNote}</span>
                </div>
              )}

              {!canPublish ? (
                <div className="alert-banner alert-danger">
                  <span>
                    Your current role (<strong>{user.role}</strong>) does not allow publishing.
                  </span>
                </div>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={loading || !draft.dataSourceId || draft.widgets.length === 0}
                    onClick={() =>
                      void publishDraftToServer(
                        activePublishAction
                          ? { idempotencyKey: activePublishAction.idempotencyKey }
                          : undefined,
                      )
                    }
                    data-testid="publish-btn"
                  >
                    <Rocket size={16} />{' '}
                    {loading
                      ? 'Publishing...'
                      : activePublishAction
                        ? 'Resume / Retry Publish (Idempotent)'
                        : `Publish v${draft.publishedVersion + 1}`}
                  </button>

                  {!activePublishAction && (
                    <button
                      type="button"
                      className="btn"
                      disabled={loading || !draft.dataSourceId || draft.widgets.length === 0}
                      onClick={() => void publishDraftToServer({ simulateInterrupt: true })}
                      data-testid="simulate-interrupt-publish-btn"
                    >
                      Simulate Interrupt Mid-Publish
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              marginTop: 20,
              paddingTop: 14,
              borderTop: '1px solid var(--border)',
            }}
          >
            <button
              type="button"
              className="btn"
              disabled={currentStep <= 1}
              onClick={() => setWizardStep((currentStep - 1) as WizardStep)}
            >
              <ArrowLeft size={15} /> Previous Step
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={currentStep >= 5}
              onClick={() => setWizardStep((currentStep + 1) as WizardStep)}
            >
              Next Step <ArrowRight size={15} />
            </button>
          </div>
        </div>

        {/* Right Inspector */}
        <aside className="card" style={{ padding: 16 }} aria-label="Widget and State Inspector">
          <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
            {(['properties', 'data', 'temp'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                className={`btn btn-sm ${activeInspectorTab === tab ? 'btn-primary' : ''}`}
                onClick={() => setActiveInspectorTab(tab)}
              >
                {tab === 'properties' ? 'Properties' : tab === 'data' ? 'Data' : 'Scratchpad'}
              </button>
            ))}
          </div>

          {activeInspectorTab === 'properties' && (
            <div>
              {!selectedWidget ? (
                <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  Select a widget on the canvas to configure its title, metrics, and layout span.
                </p>
              ) : (
                <WidgetInspector
                  widget={selectedWidget}
                  dataSourceId={draft.dataSourceId}
                  readOnly={readOnly}
                  onChange={(patch) => updateWidget(selectedWidget.id, patch)}
                />
              )}
            </div>
          )}

          {activeInspectorTab === 'data' && (
            <div style={{ fontSize: '0.84rem' }}>
              <strong>{ds?.name ?? 'No source selected'}</strong>
              {ds && (
                <ul style={{ paddingLeft: 18, marginTop: 8 }}>
                  {ds.columns.map((c) => (
                    <li key={c.name}>
                      <code>{c.name}</code> ({c.type})
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeInspectorTab === 'temp' && (
            <div>
              <div className="field-group">
                <label htmlFor="scratch-notes">Temporary Analyst Notes</label>
                <textarea
                  id="scratch-notes"
                  className="input"
                  rows={5}
                  disabled={readOnly}
                  placeholder="Unsaved calculation notes & review reminders..."
                  value={scratchNotes}
                  onChange={(e) => setScratchNotes(e.target.value)}
                />
              </div>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}>
                Scratch notes and intermediate calculator values are captured continuously into your
                resumable SessionState.
              </p>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}

function WidgetCanvas({
  widgets,
  dataSourceId,
  selectedWidgetIds,
  readOnly,
  calculatorTemp,
  onSelect,
  onRemove,
  onUpdateCalcTemp,
}: {
  widgets: WidgetConfig[];
  dataSourceId: string | null;
  selectedWidgetIds: string[];
  readOnly: boolean;
  calculatorTemp: Record<string, CalculatorTempState>;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onUpdateCalcTemp: (id: string, patch: Partial<CalculatorTempState>) => void;
}) {
  if (widgets.length === 0) {
    return (
      <div
        style={{
          padding: 28,
          border: '2px dashed var(--border)',
          borderRadius: 10,
          textAlign: 'center',
          color: 'var(--text-muted)',
        }}
      >
        No widgets yet. Add a Chart, KPI, Table, or Calculator widget above.
      </div>
    );
  }

  return (
    <div className="canvas-grid">
      {widgets.map((w) => (
        <WidgetRenderer
          key={w.id}
          widget={w}
          dataSourceId={dataSourceId}
          selected={selectedWidgetIds.includes(w.id)}
          readOnly={readOnly}
          calcTemp={calculatorTemp[w.id]}
          onSelect={() => onSelect(w.id)}
          onRemove={() => onRemove(w.id)}
          onUpdateCalcTemp={(patch) => onUpdateCalcTemp(w.id, patch)}
        />
      ))}
    </div>
  );
}

function WidgetInspector({
  widget,
  dataSourceId,
  readOnly,
  onChange,
}: {
  widget: WidgetConfig;
  dataSourceId: string | null;
  readOnly: boolean;
  onChange: (patch: Partial<WidgetConfig>) => void;
}) {
  const ds = getDataSourceById(dataSourceId);
  const numCols = ds?.columns.filter((c) => c.type === 'number') ?? [];
  const strCols = ds?.columns.filter((c) => c.type === 'string') ?? [];

  return (
    <div>
      <div className="field-group">
        <label htmlFor="widget-title-input">Widget Title</label>
        <input
          id="widget-title-input"
          className="input"
          disabled={readOnly}
          value={widget.title}
          onChange={(e) => onChange({ title: e.target.value })}
        />
      </div>

      <div className="field-group">
        <label htmlFor="widget-span-select">Grid Width</label>
        <select
          id="widget-span-select"
          className="input"
          disabled={readOnly}
          value={widget.colSpan}
          onChange={(e) => onChange({ colSpan: Number(e.target.value) as 1 | 2 })}
        >
          <option value={1}>Half Width (1 col)</option>
          <option value={2}>Full Width (2 cols)</option>
        </select>
      </div>

      {widget.type === 'chart' && widget.chart && (
        <>
          <div className="field-group">
            <label htmlFor="chart-x">Category Axis (X)</label>
            <select
              id="chart-x"
              className="input"
              disabled={readOnly}
              value={widget.chart.xField}
              onChange={(e) =>
                onChange({ chart: { ...widget.chart!, xField: e.target.value } })
              }
            >
              {strCols.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field-group">
            <label htmlFor="chart-y">Metric Axis (Y)</label>
            <select
              id="chart-y"
              className="input"
              disabled={readOnly}
              value={widget.chart.yField}
              onChange={(e) =>
                onChange({ chart: { ...widget.chart!, yField: e.target.value } })
              }
            >
              {numCols.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </>
      )}

      {widget.type === 'kpi' && widget.kpi && (
        <>
          <div className="field-group">
            <label htmlFor="kpi-metric">Metric Field</label>
            <select
              id="kpi-metric"
              className="input"
              disabled={readOnly}
              value={widget.kpi.metricField}
              onChange={(e) =>
                onChange({ kpi: { ...widget.kpi!, metricField: e.target.value } })
              }
            >
              {numCols.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field-group">
            <label htmlFor="kpi-target">Target Goal</label>
            <input
              id="kpi-target"
              type="number"
              className="input"
              disabled={readOnly}
              value={widget.kpi.target}
              onChange={(e) =>
                onChange({ kpi: { ...widget.kpi!, target: Number(e.target.value) || 0 } })
              }
            />
          </div>
        </>
      )}

      {widget.type === 'calculator' && widget.calculator && (
        <>
          <div className="field-group">
            <label htmlFor="calc-field">Target Field</label>
            <select
              id="calc-field"
              className="input"
              disabled={readOnly}
              value={widget.calculator.targetField}
              onChange={(e) =>
                onChange({ calculator: { ...widget.calculator!, targetField: e.target.value } })
              }
            >
              {numCols.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field-group">
            <label htmlFor="calc-mult">Multiplier</label>
            <input
              id="calc-mult"
              type="number"
              step="0.05"
              className="input"
              disabled={readOnly}
              value={widget.calculator.multiplier}
              onChange={(e) =>
                onChange({
                  calculator: { ...widget.calculator!, multiplier: Number(e.target.value) || 1 },
                })
              }
            />
          </div>
          <div className="field-group">
            <label htmlFor="calc-adj">Adjustment (%)</label>
            <input
              id="calc-adj"
              type="number"
              className="input"
              disabled={readOnly}
              value={widget.calculator.adjustmentPct}
              onChange={(e) =>
                onChange({
                  calculator: {
                    ...widget.calculator!,
                    adjustmentPct: Number(e.target.value) || 0,
                  },
                })
              }
            />
          </div>
        </>
      )}
    </div>
  );
}
