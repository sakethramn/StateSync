export type Role = 'viewer' | 'editor' | 'admin';

export type Capability =
  | 'dashboard:read'
  | 'dashboard:edit'
  | 'dashboard:publish'
  | 'users:manage_roles';

export const ROLE_CAPABILITIES: Record<Role, Capability[]> = {
  viewer: ['dashboard:read'],
  editor: ['dashboard:read', 'dashboard:edit', 'dashboard:publish'],
  admin: ['dashboard:read', 'dashboard:edit', 'dashboard:publish', 'users:manage_roles'],
};

export function hasCapability(role: Role, capability: Capability): boolean {
  return ROLE_CAPABILITIES[role].includes(capability);
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export type WidgetType = 'chart' | 'kpi' | 'table' | 'calculator';

export type WizardStep = 1 | 2 | 3 | 4 | 5;

export interface WizardStepMeta {
  step: WizardStep;
  key: string;
  label: string;
  shortLabel: string;
  description: string;
}

export const WIZARD_STEPS: WizardStepMeta[] = [
  {
    step: 1,
    key: 'data-source',
    label: 'Choose Data Source',
    shortLabel: 'Data Source',
    description: 'Select the dataset powering your analytics widgets.',
  },
  {
    step: 2,
    key: 'add-widgets',
    label: 'Add Widgets',
    shortLabel: 'Add Widgets',
    description: 'Compose your dashboard with charts, KPIs, tables, and calculators.',
  },
  {
    step: 3,
    key: 'configure-widgets',
    label: 'Configure Widgets',
    shortLabel: 'Configure',
    description: 'Bind metrics, aggregations, and temporary calculator formulas.',
  },
  {
    step: 4,
    key: 'review',
    label: 'Review',
    shortLabel: 'Review',
    description: 'Inspect layout, live calculations, and readiness before publishing.',
  },
  {
    step: 5,
    key: 'publish',
    label: 'Publish',
    shortLabel: 'Publish',
    description: 'Run the idempotent multi-stage publish pipeline.',
  },
];

export interface DataColumn {
  name: string;
  label: string;
  type: 'string' | 'number';
}

export interface DataSource {
  id: string;
  name: string;
  category: string;
  description: string;
  columns: DataColumn[];
  rows: Record<string, string | number>[];
}

export interface ChartWidgetConfig {
  chartType: 'bar' | 'line' | 'area';
  xField: string;
  yField: string;
  aggregation: 'sum' | 'avg' | 'count';
  color: string;
}

export interface KpiWidgetConfig {
  metricField: string;
  aggregation: 'sum' | 'avg' | 'max' | 'min' | 'count';
  prefix: string;
  suffix: string;
  target: number;
}

export interface TableWidgetConfig {
  columns: string[];
  sortBy: string;
  sortDir: 'asc' | 'desc';
  limit: number;
}

export interface CalculatorWidgetConfig {
  targetField: string;
  operation: 'sum' | 'avg' | 'margin' | 'forecast';
  multiplier: number;
  adjustmentPct: number;
  customExpression: string;
}

export interface WidgetConfig {
  id: string;
  type: WidgetType;
  title: string;
  colSpan: 1 | 2;
  chart?: ChartWidgetConfig;
  kpi?: KpiWidgetConfig;
  table?: TableWidgetConfig;
  calculator?: CalculatorWidgetConfig;
}

export interface CalculatorTempState {
  widgetId: string;
  scratchInputs: number[];
  pendingInput: string;
  intermediateResult: number | null;
  expressionPreview: string;
  notes: string;
  updatedAt: number;
}

export interface DashboardDraft {
  dashboardId: string;
  title: string;
  description: string;
  dataSourceId: string | null;
  widgets: WidgetConfig[];
  publishedVersion: number;
  status: 'draft' | 'publishing' | 'published';
  lastPublishedAt: number | null;
}

export interface DashboardRecord {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  dataSourceId: string | null;
  widgets: WidgetConfig[];
  publishedVersion: number;
  status: 'draft' | 'publishing' | 'published';
  lastPublishedAt: number | null;
  updatedAt: number;
}
