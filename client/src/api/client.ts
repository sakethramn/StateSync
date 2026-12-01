import type { DashboardRecord, Role, UserProfile, WidgetConfig } from '@statesync/shared';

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
  publishDashboard(token: string, id: string) {
    return request<{ dashboard: DashboardRecord }>(
      `/api/dashboards/${id}/publish`,
      { method: 'POST' },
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
};
