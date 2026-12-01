import {
  mergeRemoteOperation,
  type SessionState,
  type StoredServerOperation,
  type SyncOperation,
} from '@statesync/shared';
import { apiClient } from '../api/client';
import {
  enqueueLocalOp,
  getPendingLocalOps,
  listRecentLocalOps,
  markLocalOpsAcked,
  markLocalOpsFailed,
  saveLocalSnapshot,
} from '../storage/localStore';
import { useAppStore } from '../store/useAppStore';

export type ConnectivityStatus = 'online' | 'offline' | 'syncing' | 'conflict';

class SyncEngine {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private activeToken: string | null = null;
  private activeUserId: string | null = null;
  private activeDeviceId: string | null = null;
  private isFlushing = false;

  private getLastSeqKey(userId: string): string {
    return `statesync_last_seq_${userId}`;
  }

  getLastSeq(userId: string): number {
    const raw = localStorage.getItem(this.getLastSeqKey(userId));
    return raw ? Number(raw) || 0 : 0;
  }

  setLastSeq(userId: string, seq: number): void {
    const prev = this.getLastSeq(userId);
    if (seq > prev) {
      localStorage.setItem(this.getLastSeqKey(userId), String(seq));
    }
  }

  connect(token: string, userId: string, deviceId: string): void {
    this.activeToken = token;
    this.activeUserId = userId;
    this.activeDeviceId = deviceId;

    const store = useAppStore.getState();
    if (store.simulatedOffline || !navigator.onLine) {
      store.setSyncStatus(store.conflicts.some((c) => !c.resolved) ? 'conflict' : 'offline');
      return;
    }

    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws?token=${encodeURIComponent(token)}&deviceId=${encodeURIComponent(deviceId)}`;

    try {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        useAppStore.getState().setWsConnected(true);
        void this.onReconnect();
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as {
            type: string;
            opIds?: string[];
            latestSeq?: number;
            ops?: StoredServerOperation[];
            code?: string;
            message?: string;
          };

          if (msg.type === 'sync:ack' && msg.opIds) {
            void this.handleAck(msg.opIds, msg.latestSeq);
          } else if (
            (msg.type === 'sync:op_broadcast' || msg.type === 'sync:replay_response') &&
            Array.isArray(msg.ops)
          ) {
            this.handleIncomingOps(msg.ops, msg.latestSeq);
          } else if (msg.type === 'sync:error') {
            useAppStore
              .getState()
              .setError(msg.message ?? `Sync error (${msg.code ?? 'UNKNOWN'})`);
          }
        } catch {
          // Ignore malformed ws messages
        }
      };

      ws.onclose = () => {
        useAppStore.getState().setWsConnected(false);
        this.ws = null;
        this.scheduleReconnect();
      };

      ws.onerror = () => {
        useAppStore.getState().setWsConnected(false);
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  disconnect(): void {
    if (this.reconnectTimer) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.activeToken = null;
    this.activeUserId = null;
    this.activeDeviceId = null;
    useAppStore.getState().setWsConnected(false);
  }

  private scheduleReconnect(): void {
    if (!this.activeToken || !this.activeUserId || !this.activeDeviceId) return;
    const store = useAppStore.getState();
    if (store.simulatedOffline || !navigator.onLine) return;
    if (this.reconnectTimer) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (this.activeToken && this.activeUserId && this.activeDeviceId) {
        this.connect(this.activeToken, this.activeUserId, this.activeDeviceId);
      }
    }, 1500);
  }

  private async onReconnect(): Promise<void> {
    await this.flushQueue();
    await this.requestMissedOps();
  }

  async requestMissedOps(): Promise<void> {
    const store = useAppStore.getState();
    if (!store.token || !store.user || store.simulatedOffline || !navigator.onLine) return;
    const sinceSeq = this.getLastSeq(store.user.id);
    const docId = store.draft?.dashboardId ?? '';

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'sync:replay_request', docId, sinceSeq }));
      return;
    }

    try {
      const res = await apiClient.fetchMissedOps(store.token, docId, sinceSeq);
      this.handleIncomingOps(res.ops, res.latestSeq);
    } catch {
      // Will retry later
    }
  }

  async recordAndSyncOperation(fieldPath: string, value: unknown): Promise<void> {
    const store = useAppStore.getState();
    if (!store.user || !store.draft) return;

    const now = Date.now();
    const baseLamport = store.fieldVersions[fieldPath]?.lamport ?? 0;
    const nextLamport = store.lamportClock + 1;
    const opId = `op-${store.deviceId}-${nextLamport}-${Math.random().toString(36).slice(2, 7)}`;

    const op: SyncOperation = {
      opId,
      docId: store.draft.dashboardId,
      userId: store.user.id,
      deviceId: store.deviceId,
      deviceLabel: store.deviceLabel,
      lamport: nextLamport,
      baseLamport,
      fieldPath,
      value,
      idempotencyKey: opId,
      timestamp: now,
    };

    store.bumpLamportAndFieldVersion(fieldPath, nextLamport, now);

    await enqueueLocalOp(op);
    await this.refreshPendingMetrics();

    if (store.simulatedOffline || !navigator.onLine) {
      store.setSyncStatus(store.conflicts.some((c) => !c.resolved) ? 'conflict' : 'offline');
      return;
    }

    await this.flushQueue();
  }

  async flushQueue(): Promise<void> {
    if (this.isFlushing) return;
    const store = useAppStore.getState();
    if (!store.user || !store.token) return;
    if (store.simulatedOffline || !navigator.onLine) {
      store.setSyncStatus(store.conflicts.some((c) => !c.resolved) ? 'conflict' : 'offline');
      return;
    }

    this.isFlushing = true;
    try {
      const pending = await getPendingLocalOps(store.user.id);
      if (pending.length === 0) {
        this.updateIdleStatus();
        return;
      }

      store.setSyncStatus('syncing');

      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'sync:ops', ops: pending }));
      } else {
        // HTTP fallback
        try {
          const res = await apiClient.pushSyncOps(store.token, pending);
          await this.handleAck(res.ackedOpIds, res.latestSeq);
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'HTTP sync failed';
          if (msg.toLowerCase().includes('permission denied')) {
            await markLocalOpsFailed(
              pending.map((p) => p.opId),
              msg,
            );
            store.setError(msg);
          }
          await this.refreshPendingMetrics();
        }
      }
    } finally {
      this.isFlushing = false;
    }
  }

  async pushSnapshot(snapshot: SessionState): Promise<void> {
    const store = useAppStore.getState();
    if (!store.token || store.simulatedOffline || !navigator.onLine) return;

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'sync:snapshot', snapshot }));
      return;
    }

    try {
      await apiClient.saveRemoteSnapshot(store.token, snapshot);
    } catch {
      // Offline or transient error; local IndexedDB already has it
    }
  }

  private async handleAck(opIds: string[], latestSeq?: number): Promise<void> {
    const store = useAppStore.getState();
    await markLocalOpsAcked(opIds);
    if (store.user && typeof latestSeq === 'number') {
      this.setLastSeq(store.user.id, latestSeq);
    }
    await this.refreshPendingMetrics();
    this.updateIdleStatus();
  }

  private handleIncomingOps(ops: StoredServerOperation[], latestSeq?: number): void {
    const store = useAppStore.getState();
    if (!store.user) return;

    for (const op of ops) {
      this.setLastSeq(store.user.id, op.seq);
      const currentSnap = store.buildCurrentSnapshot();
      if (!currentSnap || currentSnap.docId !== op.docId) continue;

      const outcome = mergeRemoteOperation(currentSnap, op);
      if (outcome.conflict) {
        store.addConflict(outcome.conflict);
      } else if (outcome.applied) {
        store.applyRemoteMergedState(outcome.state);
        void saveLocalSnapshot(outcome.state);
      }
    }

    if (typeof latestSeq === 'number') {
      this.setLastSeq(store.user.id, latestSeq);
    }
    this.updateIdleStatus();
  }

  async refreshPendingMetrics(): Promise<void> {
    const store = useAppStore.getState();
    if (!store.user) return;
    const pending = await getPendingLocalOps(store.user.id);
    const recent = await listRecentLocalOps(store.user.id, 20);
    store.setQueueTelemetry(pending.length, recent);
  }

  updateIdleStatus(): void {
    const store = useAppStore.getState();
    if (store.conflicts.some((c) => !c.resolved)) {
      store.setSyncStatus('conflict');
    } else if (store.simulatedOffline || !navigator.onLine) {
      store.setSyncStatus('offline');
    } else {
      store.setSyncStatus('online');
    }
  }
}

export const syncEngine = new SyncEngine();
