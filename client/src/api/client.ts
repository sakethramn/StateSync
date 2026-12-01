import type {
  DashboardRecord,
  Role,
  SessionState,
  StoredServerOperation,
  SyncOperation,
  UserProfile,
  WidgetConfig,
} from '@statesync/shared';

const API_BASE = '';

export class ApiError extends Error {
  status: number;
  body: Record<string, unknown>;

  constructor(message: string, status: number, body: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

async function request<T>(path: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const text = await res.text();
  const json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  if (!res.ok) {
    throw new ApiError(
      typeof json.error === 'string' ? json.error : `Request failed (${res.status})`,
      res.status,
      json,
    );
  }
  return json as T;
}

export const apiClient = {
  login(email: string, password: string, deviceId: string) {
    return request<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, deviceId }),
    });
  },
  logout(token: string) {
    return request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }, token);
  },
  me(token: string) {
    return request<{ user: UserProfile }>('/api/auth/me', {}, token);
  },
  listDashboards(token: string) {
    return request<{ dashboards: DashboardRecord[] }>('/api/dashboards', {}, token);
  },
  createDashboard(
    token: string,
    payload: {
      id?: string;
      title: string;
      description: string;
      dataSourceId: string | null;
      widgets: WidgetConfig[];
    },
  ) {
    return request<{ dashboard: DashboardRecord }>(
      '/api/dashboards',
      { method: 'POST', body: JSON.stringify(payload) },
      token,
    );
  },
  updateDashboard(
    token: string,
    id: string,
    payload: {
      title: string;
      description: string;
      dataSourceId: string | null;
      widgets: WidgetConfig[];
    },
  ) {
    return request<{ dashboard: DashboardRecord }>(
      `/api/dashboards/${id}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token,
    );
  },
  publishDashboard(
    token: string,
    id: string,
    options?: { idempotencyKey?: string; interruptAfterStage?: 'validating' | 'preparing' },
  ) {
    return request<{
      dashboard?: DashboardRecord;
      interrupted?: boolean;
      stage: string;
      idempotencyKey: string;
      idempotentReplay?: boolean;
      message?: string;
    }>(
      `/api/dashboards/${id}/publish`,
      { method: 'POST', body: JSON.stringify(options ?? {}) },
      token,
    );
  },
  simulateRole(token: string, role: Role) {
    return request<{ user: UserProfile }>(
      '/api/demo/set-role',
      { method: 'POST', body: JSON.stringify({ role }) },
      token,
    );
  },
  pushSyncOps(token: string, ops: SyncOperation[]) {
    return request<{ ackedOpIds: string[]; latestSeq: number }>(
      '/api/sync/ops',
      { method: 'POST', body: JSON.stringify({ ops }) },
      token,
    );
  },
  fetchMissedOps(token: string, docId: string, sinceSeq: number) {
    const params = new URLSearchParams({ docId, sinceSeq: String(sinceSeq) });
    return request<{ ops: StoredServerOperation[]; latestSeq: number }>(
      `/api/sync/ops?${params.toString()}`,
      {},
      token,
    );
  },
  saveRemoteSnapshot(token: string, snapshot: SessionState) {
    return request<{ snapshot: SessionState }>(
      '/api/sync/snapshot',
      { method: 'PUT', body: JSON.stringify({ snapshot }) },
      token,
    );
  },
  fetchLatestRemoteSnapshot(token: string) {
    return request<{ snapshot: SessionState | null }>('/api/sync/snapshots/latest', {}, token);
  },
};
