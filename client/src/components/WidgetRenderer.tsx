import {
  computeAggregation,
  getDataSourceById,
  type CalculatorTempState,
  type WidgetConfig,
} from '@statesync/shared';
import { BarChart3, Calculator, Gauge, Table as TableIcon, Trash2 } from 'lucide-react';

interface WidgetRendererProps {
  widget: WidgetConfig;
  dataSourceId: string | null;
  selected: boolean;
  readOnly: boolean;
  calcTemp?: CalculatorTempState;
  onSelect: () => void;
  onRemove?: () => void;
  onUpdateCalcTemp?: (patch: Partial<CalculatorTempState>) => void;
}

export function WidgetRenderer({
  widget,
  dataSourceId,
  selected,
  readOnly,
  calcTemp,
  onSelect,
  onRemove,
  onUpdateCalcTemp,
}: WidgetRendererProps) {
  const ds = getDataSourceById(dataSourceId);
  const rows = ds?.rows ?? [];

  const Icon =
    widget.type === 'chart'
      ? BarChart3
      : widget.type === 'kpi'
        ? Gauge
        : widget.type === 'table'
          ? TableIcon
          : Calculator;

  return (
    <article
      className={`widget-card ${selected ? 'selected' : ''} ${widget.colSpan === 2 ? 'span-2' : ''}`}
      onClick={onSelect}
      data-testid={`widget-${widget.id}`}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          marginBottom: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Icon size={17} color="#2563eb" />
          <strong style={{ fontSize: '0.95rem' }}>{widget.title}</strong>
          <span className="badge badge-slate">{widget.type}</span>
        </div>
        {!readOnly && onRemove && (
          <button
            type="button"
            className="btn btn-sm"
            aria-label={`Remove ${widget.title}`}
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
          >
            <Trash2 size={14} />
          </button>
        )}
      </div>

      {!ds ? (
        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
          Choose a data source in Step 1 to preview live metrics.
        </p>
      ) : widget.type === 'kpi' && widget.kpi ? (
        <KpiBody rows={rows} config={widget.kpi} />
      ) : widget.type === 'chart' && widget.chart ? (
        <ChartBody rows={rows} config={widget.chart} />
      ) : widget.type === 'table' && widget.table ? (
        <TableBody rows={rows} columns={ds.columns} config={widget.table} />
      ) : widget.type === 'calculator' && widget.calculator ? (
        <CalculatorBody
          rows={rows}
          config={widget.calculator}
          temp={calcTemp}
          readOnly={readOnly}
          onUpdateTemp={onUpdateCalcTemp}
        />
      ) : null}
    </article>
  );
}

function KpiBody({
  rows,
  config,
}: {
  rows: Record<string, string | number>[];
  config: NonNullable<WidgetConfig['kpi']>;
}) {
  const val = computeAggregation(rows, config.metricField, config.aggregation);
  const formatted = Number.isInteger(val) ? val.toLocaleString() : val.toFixed(1);
  const pct = config.target > 0 ? Math.min(100, Math.round((val / config.target) * 100)) : 0;

  return (
    <div>
      <div style={{ fontSize: '1.9rem', fontWeight: 700, letterSpacing: '-0.02em' }}>
        {config.prefix}
        {formatted}
        {config.suffix}
      </div>
      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 4 }}>
        {config.aggregation.toUpperCase()} of <code>{config.metricField}</code> · Target:{' '}
        {config.prefix}
        {config.target.toLocaleString()}
        {config.suffix} ({pct}%)
      </div>
      <div
        style={{
          height: 7,
          background: '#e2e8f0',
          borderRadius: 999,
          marginTop: 8,
          overflow: 'hidden',
        }}
      >
        <div style={{ width: `${pct}%`, height: '100%', background: '#2563eb' }} />
      </div>
    </div>
  );
}

function ChartBody({
  rows,
  config,
}: {
  rows: Record<string, string | number>[];
  config: NonNullable<WidgetConfig['chart']>;
}) {
  const grouped = new Map<string, number[]>();
  for (const row of rows) {
    const key = String(row[config.xField] ?? 'Other');
    const val = Number(row[config.yField]);
    if (!grouped.has(key)) grouped.set(key, []);
    if (Number.isFinite(val)) grouped.get(key)!.push(val);
  }

  const entries = Array.from(grouped.entries()).map(([label, nums]) => {
    let value = 0;
    if (config.aggregation === 'count') value = nums.length;
    else if (config.aggregation === 'sum') value = nums.reduce((a, b) => a + b, 0);
    else value = nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
    return { label, value };
  });

  const maxVal = Math.max(1, ...entries.map((e) => e.value));

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, height: 150, paddingTop: 12 }}>
        {entries.map((entry) => {
          const hPct = Math.max(6, Math.round((entry.value / maxVal) * 100));
          return (
            <div
              key={entry.label}
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                height: '100%',
                justifyContent: 'flex-end',
              }}
            >
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: 4 }}>
                {Math.round(entry.value).toLocaleString()}
              </span>
              <div
                style={{
                  width: '100%',
                  maxWidth: 52,
                  height: `${hPct}%`,
                  background: config.color || '#2563eb',
                  borderRadius: config.chartType === 'line' ? '999px' : '6px 6px 0 0',
                  opacity: config.chartType === 'area' ? 0.72 : 1,
                }}
              />
              <span
                style={{
                  fontSize: '0.75rem',
                  marginTop: 6,
                  textAlign: 'center',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  maxWidth: '100%',
                }}
              >
                {entry.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TableBody({
  rows,
  columns,
  config,
}: {
  rows: Record<string, string | number>[];
  columns: { name: string; label: string }[];
  config: NonNullable<WidgetConfig['table']>;
}) {
  const activeCols = columns.filter((c) => config.columns.includes(c.name));
  const sorted = [...rows]
    .sort((a, b) => {
      const av = a[config.sortBy] ?? '';
      const bv = b[config.sortBy] ?? '';
      const cmp =
        typeof av === 'number' && typeof bv === 'number'
          ? av - bv
          : String(av).localeCompare(String(bv));
      return config.sortDir === 'asc' ? cmp : -cmp;
    })
    .slice(0, config.limit);

  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
        <thead>
          <tr>
            {activeCols.map((col) => (
              <th
                key={col.name}
                style={{
                  textAlign: 'left',
                  padding: '6px 8px',
                  borderBottom: '1px solid var(--border)',
                  color: 'var(--text-muted)',
                }}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row, idx) => (
            <tr key={idx}>
              {activeCols.map((col) => (
                <td
                  key={col.name}
                  style={{ padding: '6px 8px', borderBottom: '1px solid var(--border)' }}
                >
                  {typeof row[col.name] === 'number'
                    ? Number(row[col.name]).toLocaleString()
                    : String(row[col.name] ?? '')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CalculatorBody({
  rows,
  config,
  temp,
  readOnly,
  onUpdateTemp,
}: {
  rows: Record<string, string | number>[];
  config: NonNullable<WidgetConfig['calculator']>;
  temp?: CalculatorTempState;
  readOnly: boolean;
  onUpdateTemp?: (patch: Partial<CalculatorTempState>) => void;
}) {
  const baseValue = computeAggregation(
    rows,
    config.targetField,
    config.operation === 'avg' ? 'avg' : 'sum',
  );
  const scratchInputs = temp?.scratchInputs ?? [];
  const scratchSum = scratchInputs.reduce((a, b) => a + b, 0);
  const computed =
    (baseValue + scratchSum) * config.multiplier * (1 + config.adjustmentPct / 100);
  const intermediate = temp?.intermediateResult ?? computed;

  return (
    <div onClick={(e) => e.stopPropagation()}>
      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 6 }}>
        Base ({config.targetField}): <strong>{Math.round(baseValue).toLocaleString()}</strong> ·
        Multiplier: <strong>{config.multiplier}x</strong> · Adj:{' '}
        <strong>{config.adjustmentPct}%</strong>
      </div>

      <div
        style={{
          padding: '10px 12px',
          background: 'var(--surface-alt)',
          border: '1px dashed var(--border-strong)',
          borderRadius: 8,
          marginBottom: 8,
        }}
      >
        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          Intermediate Calculation Result (persisted in temp state)
        </div>
        <div style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--primary)' }}>
          {intermediate.toLocaleString(undefined, { maximumFractionDigits: 2 })}
        </div>
        {scratchInputs.length > 0 && (
          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 3 }}>
            Scratch adjustments: [{scratchInputs.join(' + ')}] = {scratchSum.toLocaleString()}
          </div>
        )}
      </div>

      {!readOnly && onUpdateTemp && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <input
            type="number"
            className="input"
            style={{ flex: 1, minWidth: 110, padding: '5px 8px' }}
            placeholder="Add adjustment..."
            aria-label="Calculator scratch input"
            value={temp?.pendingInput ?? ''}
            onChange={(e) => onUpdateTemp({ pendingInput: e.target.value })}
          />
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => {
              const num = Number(temp?.pendingInput);
              if (!Number.isFinite(num)) return;
              const nextInputs = [...scratchInputs, num];
              const nextSum = nextInputs.reduce((a, b) => a + b, 0);
              const nextResult =
                (baseValue + nextSum) * config.multiplier * (1 + config.adjustmentPct / 100);
              onUpdateTemp({
                scratchInputs: nextInputs,
                pendingInput: '',
                intermediateResult: Number(nextResult.toFixed(2)),
                expressionPreview: `(${Math.round(baseValue)} + ${nextSum}) * ${config.multiplier} * (1 + ${config.adjustmentPct}%)`,
              });
            }}
          >
            + Add & Compute
          </button>
          {scratchInputs.length > 0 && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() =>
                onUpdateTemp({
                  scratchInputs: [],
                  pendingInput: '',
                  intermediateResult: null,
                  expressionPreview: '',
                })
              }
            >
              Reset
            </button>
          )}
        </div>
      )}
    </div>
  );
}
