import type { SessionState } from '@statesync/shared';

type TabMessage =
  | { type: 'tab:state_sync'; tabId: string; snapshot: SessionState }
  | { type: 'tab:logout'; tabId: string };

class TabSyncManager {
  private channel: BroadcastChannel | null = null;
  readonly tabId = `tab-${Math.random().toString(36).slice(2, 9)}`;

  start(onStateSync: (snapshot: SessionState) => void, onLogout: () => void): void {
    if (typeof BroadcastChannel === 'undefined') return;
    if (this.channel) this.channel.close();

    this.channel = new BroadcastChannel('statesync-tabs');
    this.channel.onmessage = (event: MessageEvent<TabMessage>) => {
      const msg = event.data;
      if (!msg || msg.tabId === this.tabId) return;
      if (msg.type === 'tab:state_sync') {
        onStateSync(msg.snapshot);
      } else if (msg.type === 'tab:logout') {
        onLogout();
      }
    };
  }

  broadcastState(snapshot: SessionState): void {
    if (!this.channel) return;
    const msg: TabMessage = { type: 'tab:state_sync', tabId: this.tabId, snapshot };
    this.channel.postMessage(msg);
  }

  broadcastLogout(): void {
    if (!this.channel) return;
    const msg: TabMessage = { type: 'tab:logout', tabId: this.tabId };
    this.channel.postMessage(msg);
  }

  stop(): void {
    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }
  }
}

export const tabSync = new TabSyncManager();
