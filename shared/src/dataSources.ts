import type { DataSource, WidgetConfig, WidgetType } from './types.js';

export const DATA_SOURCES: DataSource[] = [
  {
    id: 'sales-q4',
    name: 'Q4 Regional Revenue & Pipeline',
    category: 'Finance & Sales',
    description: 'Monthly revenue, pipeline deals, and gross margin across territories.',
    columns: [
      { name: 'region', label: 'Region', type: 'string' },
      { name: 'month', label: 'Month', type: 'string' },
      { name: 'revenue', label: 'Revenue ($)', type: 'number' },
      { name: 'cost', label: 'Cost ($)', type: 'number' },
      { name: 'deals', label: 'Closed Deals', type: 'number' },
    ],
    rows: [
      { region: 'North America', month: 'Oct', revenue: 142000, cost: 58000, deals: 34 },
      { region: 'Europe', month: 'Oct', revenue: 98500, cost: 41200, deals: 25 },
      { region: 'APAC', month: 'Oct', revenue: 76000, cost: 31000, deals: 19 },
      { region: 'North America', month: 'Nov', revenue: 165000, cost: 64000, deals: 41 },
      { region: 'Europe', month: 'Nov', revenue: 112000, cost: 45800, deals: 29 },
      { region: 'APAC', month: 'Nov', revenue: 89400, cost: 34500, deals: 24 },
      { region: 'North America', month: 'Dec', revenue: 194000, cost: 72000, deals: 48 },
      { region: 'Europe', month: 'Dec', revenue: 128500, cost: 49000, deals: 33 },
    ],
  },
  {
    id: 'product-telemetry',
    name: 'SaaS Product Activation & Usage',
    category: 'Product Analytics',
    description: 'Weekly active teams, onboarding completion, and API throughput.',
    columns: [
      { name: 'segment', label: 'Plan Segment', type: 'string' },
      { name: 'week', label: 'Week', type: 'string' },
      { name: 'activeTeams', label: 'Active Teams', type: 'number' },
      { name: 'activationRate', label: 'Activation (%)', type: 'number' },
      { name: 'apiCallsK', label: 'API Calls (K)', type: 'number' },
    ],
    rows: [
      { segment: 'Starter', week: 'W1', activeTeams: 420, activationRate: 62, apiCallsK: 910 },
      { segment: 'Growth', week: 'W1', activeTeams: 215, activationRate: 78, apiCallsK: 2450 },
      { segment: 'Enterprise', week: 'W1', activeTeams: 64, activationRate: 91, apiCallsK: 5120 },
      { segment: 'Starter', week: 'W2', activeTeams: 455, activationRate: 65, apiCallsK: 980 },
      { segment: 'Growth', week: 'W2', activeTeams: 238, activationRate: 81, apiCallsK: 2790 },
      { segment: 'Enterprise', week: 'W2', activeTeams: 71, activationRate: 93, apiCallsK: 5640 },
    ],
  },
  {
    id: 'ops-support',
    name: 'Customer Support & SLA Health',
    category: 'Operations',
    description: 'Ticket resolution volume, CSAT scores, and first-response latency.',
    columns: [
      { name: 'queue', label: 'Queue', type: 'string' },
      { name: 'priority', label: 'Priority', type: 'string' },
      { name: 'tickets', label: 'Tickets Resolved', type: 'number' },
      { name: 'avgMinutes', label: 'Avg Response (m)', type: 'number' },
      { name: 'csat', label: 'CSAT (%)', type: 'number' },
    ],
    rows: [
      { queue: 'Billing', priority: 'High', tickets: 148, avgMinutes: 18, csat: 94 },
      { queue: 'Integrations', priority: 'Critical', tickets: 92, avgMinutes: 11, csat: 96 },
      { queue: 'Onboarding', priority: 'Medium', tickets: 215, avgMinutes: 27, csat: 91 },
      { queue: 'Security', priority: 'Critical', tickets: 44, avgMinutes: 8, csat: 98 },
      { queue: 'General', priority: 'Low', tickets: 310, avgMinutes: 42, csat: 89 },
    ],
  },
];

export function getDataSourceById(id: string | null): DataSource | undefined {
  if (!id) return undefined;
  return DATA_SOURCES.find((ds) => ds.id === id);
}

export function createDefaultWidget(type: WidgetType, dataSourceId: string | null, index: number): WidgetConfig {
  const ds = getDataSourceById(dataSourceId) ?? DATA_SOURCES[0]!;
  const strCol = ds.columns.find((c) => c.type === 'string')?.name ?? ds.columns[0]!.name;
  const numCols = ds.columns.filter((c) => c.type === 'number');
  const firstNum = numCols[0]?.name ?? ds.columns[0]!.name;
  const secondNum = numCols[1]?.name ?? firstNum;

  const id = `w-${type}-${Date.now().toString(36)}-${index}`;

  switch (type) {
    case 'chart':
      return {
        id,
        type: 'chart',
        title: `${ds.columns.find((c) => c.name === firstNum)?.label ?? firstNum} by ${ds.columns.find((c) => c.name === strCol)?.label ?? strCol}`,
        colSpan: 2,
        chart: {
          chartType: 'bar',
          xField: strCol,
          yField: firstNum,
          aggregation: 'sum',
          color: '#2563eb',
        },
      };
    case 'kpi':
      return {
        id,
        type: 'kpi',
        title: `Total ${ds.columns.find((c) => c.name === firstNum)?.label ?? firstNum}`,
        colSpan: 1,
        kpi: {
          metricField: firstNum,
          aggregation: 'sum',
          prefix: firstNum === 'revenue' || firstNum === 'cost' ? '$' : '',
          suffix: '',
          target: 500000,
        },
      };
    case 'table':
      return {
        id,
        type: 'table',
        title: `${ds.name} Breakdown`,
        colSpan: 2,
        table: {
          columns: ds.columns.map((c) => c.name),
          sortBy: firstNum,
          sortDir: 'desc',
          limit: 6,
        },
      };
    case 'calculator':
      return {
        id,
        type: 'calculator',
        title: `Aggregation Calculator (${secondNum})`,
        colSpan: 1,
        calculator: {
          targetField: firstNum,
          operation: 'forecast',
          multiplier: 1.15,
          adjustmentPct: 8,
          customExpression: 'base * multiplier * (1 + adjustmentPct / 100)',
        },
      };
  }
}

export function computeAggregation(
  rows: Record<string, string | number>[],
  field: string,
  agg: 'sum' | 'avg' | 'max' | 'min' | 'count',
): number {
  if (agg === 'count') return rows.length;
  const values = rows
    .map((r) => Number(r[field]))
    .filter((v) => Number.isFinite(v));
  if (values.length === 0) return 0;
  if (agg === 'sum') return values.reduce((a, b) => a + b, 0);
  if (agg === 'avg') return values.reduce((a, b) => a + b, 0) / values.length;
  if (agg === 'max') return Math.max(...values);
  return Math.min(...values);
}
