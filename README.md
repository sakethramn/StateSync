# StateSync Web — Websites That Resume Themselves

> **A resilient web execution-state engine and multi-step Dashboard Builder that captures, syncs, merges, and restores your exact working context across devices, offline drops, tab switches, browser restarts, and permission changes.**

![Challenge](https://img.shields.io/badge/Challenge-SNH--WD--01-2563eb)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178c6)
![Unit Tests](https://img.shields.io/badge/Vitest-10%20passed-059669)
![E2E Tests](https://img.shields.io/badge/Playwright-5%20passed-059669)

**Hackathon Challenge ID:** `SNH-WD-01` — *"StateSync Web: Websites That Resume Themselves"*

---

## 1. Problem Statement & Solution Mapping

Modern web applications lose live working context whenever users switch devices, drop offline, close or crash a browser, switch tabs, or return days later. Traditional apps only persist final saved records—losing scroll position, active wizard steps, widget selection, unsaved edits, temporary scratch calculations, and partially completed actions.

**StateSync Web** solves this by treating the user's live working session as a first-class, versioned, operation-logged `SessionState` inside a 5-step **Dashboard Builder** host app (`1. Choose Data Source -> 2. Add Widgets -> 3. Configure Widgets -> 4. Review -> 5. Publish`).

| Expected Output | Implemented Feature | Where It Lives in Code |
| --- | --- | --- |
| **State capture** | Continuous debounced capture + immediate flush on `visibilitychange` and `beforeunload` (Dexie IndexedDB + sync `localStorage` crash mirror + `sendBeacon`) | `shared/src/sessionState.ts`, `client/src/hooks/useSessionCapture.ts`, `client/src/storage/localStore.ts` |
| **State synchronization** | Lamport-clocked field-level operations over WebSocket (`/ws`) with HTTP fallback (`/api/sync/ops`), SQLite append-only op log, and `sinceSeq` replay | `shared/src/sync.ts`, `server/src/sync.ts`, `client/src/sync/syncEngine.ts` |
| **Conflict resolution** | Auto-merge for non-overlapping fields/widgets; concurrent same-field edits trigger an interactive Merge UI (`Keep Mine`, `Use Theirs`, `Custom Merge`) | `shared/src/sync.ts`, `client/src/components/ConflictModal.tsx`, `client/src/store/useAppStore.ts` |
| **Cross-device recovery** | Remote + local snapshot comparison on login/open surfaces a one-click **Resume Modal** naming dashboard, step, unsaved count, source device, and timestamp | `client/src/components/ResumeModal.tsx`, `server/src/sync.ts`, `client/src/store/useAppStore.ts` |
| **Offline/online transition** | Hand-written Service Worker (`sw.js`) for offline shell, connectivity badge (`ONLINE`/`OFFLINE`/`SYNCING`/`CONFLICT`), "Simulate Offline" toggle, IndexedDB op queue, and auto-replay | `client/public/sw.js`, `client/src/storage/localStore.ts`, `client/src/sync/syncEngine.ts`, `client/src/App.tsx` |
| **Restoration of unfinished workflows** | Exact 5-step wizard restoration, temporary Calculator scratchpad & intermediate results, stale-state confirmation threshold, multi-tab `BroadcastChannel`, role-downgrade read-only enforcement, and idempotent multi-stage Publish | `client/src/components/WizardBuilder.tsx`, `client/src/components/WidgetRenderer.tsx`, `client/src/sync/tabSync.ts`, `server/src/app.ts` |

---

## 2. Live Demo & Screenshots

- **Full 3-Minute Product Demo Video (1920×1080 MP4, Voiceover + Subtitles + Music):** [Watch `video-project/output/statesync-3min-demo.mp4`](video-project/output/statesync-3min-demo.mp4)
- **Editable Remotion Video Project:** [`video-project/`](video-project/) (8 modular segments, separate voiceovers, `.srt` subtitles, `NARRATION_SCRIPT.txt`, and `EDITING_INSTRUCTIONS.txt`)
- **SNH'26 Submission Presentation (13-Slide PPTX & PDF):** [Download `presentation/StateSync_Web_SNH26_Presentation.pptx`](presentation/StateSync_Web_SNH26_Presentation.pptx) · [PDF Preview](presentation/StateSync_Web_SNH26_Presentation.pdf) · [Generator & Docs](presentation/README.md)
- **Quick 37s Silent Reference Clip:** [Watch `docs/statesync-demo.mp4`](docs/statesync-demo.mp4)

### Dashboard Builder (Step 3 with Calculator Intermediate State)
![Dashboard Builder](docs/screenshots/01-dashboard-builder.png)

### Cross-Device Resume Modal (Laptop A -> Tablet B)
![Resume Modal](docs/screenshots/02-resume-modal.png)

### Interactive Conflict Resolution Merge UI
![Conflict Merge UI](docs/screenshots/03-conflict-merge.png)

### Side-by-Side Two-Device Live Demo Page
![Two-Device Demo](docs/screenshots/04-two-device-demo.png)

### Developer & Diagnostics Panel
![Developer Panel](docs/screenshots/05-developer-panel.png)

---

## 3. Features

- **5-Step Resumable Dashboard Builder:** Choose Data Source (`sales-q4`, `product-telemetry`, `ops-support`), Add Widgets (`chart`, `kpi`, `table`, `calculator`), Configure Widgets, Review, and Publish.
- **Temporary Calculation Persistence:** The **Calculator/Aggregation** widget stores scratch adjustment inputs, expression previews, and intermediate computed results in `SessionState.temp` and restores them across reloads and devices.
- **Continuous Multi-Signal Capture:** Captures UI scroll offsets (`scrollX`/`scrollY`), open panels, active inspector tab, navigation history stack, wizard step & per-step completion, widget selection, unsaved draft edits, and pending actions via 350ms debounce, `visibilitychange`, and `beforeunload`.
- **Resilient Local-First Storage:** Writes every snapshot to IndexedDB via Dexie plus a synchronous `localStorage` crash mirror (`statesync_crash_mirror_*`), with schema versioning (`v1 -> v2` migration) and safe fallback recovery if local storage is corrupted.
- **Offline App Shell & Operation Queue:** Hand-written Service Worker (`/sw.js`) caches the app shell; offline mutations queue in IndexedDB (`opQueue`) and replay automatically in Lamport order on reconnect.
- **Multi-Tab Coordination:** Same-device browser tabs coordinate via `BroadcastChannel('statesync-tabs')` so switching or editing across tabs on one device never creates false conflicts.
- **Role & Permission-Aware Restore:** Supports `viewer`, `editor`, and `admin` roles with `scrypt`-hashed credentials and session tokens. If a user's role is downgraded on the server, restored state switches to read-only with an explanatory banner and server-side `403` enforcement.
- **Idempotent Multi-Stage Publish:** Publishing uses a client-generated `idempotencyKey` persisted in `pendingActions` and a server `publish_runs` table (`validating -> preparing -> publishing -> completed`) so interrupted publishes resume cleanly without duplicating published versions.
- **Built-In Developer Panel & Two-Device Demo Page:** Inspect live `SessionState` JSON, operation queue, conflict log, simulate offline mode, age snapshots past the stale threshold (72h), inject corrupted snapshot recovery, switch roles, and demo Laptop A + Tablet B side by side.

---

## 4. Architecture Overview

```mermaid
flowchart TB
  subgraph Client["Browser Client (React + Vite + Zustand)"]
    UI["5-Step Dashboard Builder & Dev Panel"]
    Capture["useSessionCapture (Debounce / visibilitychange / beforeunload)"]
    TabSync["BroadcastChannel (Same-Device Multi-Tab)"]
    LocalStore["Dexie IndexedDB (snapshots + opQueue) + Crash Mirror"]
    SyncClient["SyncEngine (WS Client + HTTP Fallback)"]
    SW["Service Worker (sw.js Offline Shell)"]
  end

  subgraph Server["Node.js + Express + ws Backend"]
    Auth["Auth & RBAC Middleware (scrypt + Bearer Session)"]
    WSS["WebSocket Server (/ws)"]
    REST["REST API (/api/sync/*, /api/dashboards/*)"]
    OpLog["SQLite operations (Append-Only, Idempotent)"]
    SnapStore["SQLite session_snapshots"]
    DashStore["SQLite dashboards + publish_runs"]
  end

  UI --> Capture
  UI --> TabSync
  Capture --> LocalStore
  Capture --> SyncClient
  SyncClient <-->|ws:// /api/sync/ops| WSS
  SyncClient <-->|HTTP Fallback| REST
  WSS --> Auth
  REST --> Auth
  WSS --> OpLog
  WSS --> SnapStore
  REST --> OpLog
  REST --> SnapStore
  REST --> DashStore
  SW -.->|Caches App Shell| UI
```

### Cross-Device Scenario: Laptop A -> Offline -> Tablet B

```mermaid
sequenceDiagram
  participant LA as Laptop A (Device 1)
  participant IDB as Laptop A IndexedDB
  participant Srv as Server (WS + SQLite)
  participant TB as Tablet B (Device 2)

  LA->>LA: Edits dashboard title, Step 3 & Calculator temp
  LA->>IDB: Saves SessionState + Op #2
  LA->>Srv: Sends Op #2 + Snapshot via WebSocket
  Srv->>Srv: Stores in operations & session_snapshots
  LA->>LA: Goes Offline (WS closed, future edits queued in IDB)
  TB->>Srv: Logs in as same user (new deviceId)
  TB->>Srv: GET /api/sync/snapshots/latest
  Srv-->>TB: Returns Laptop A snapshot (title, Step 3, Laptop A, timestamp)
  TB->>TB: Shows Resume Modal -> User clicks "Resume Exact State"
  TB->>TB: Restores draft, Step 3, selection, scrollY & Calculator temp
```

---

## 5. State Model

### `SessionState` (`shared/src/sessionState.ts`)

```ts
export interface SessionState {
  schemaVersion: number; // Current: 2 (migrates v1 -> v2)
  userId: string;
  docId: string;
  ui: {
    scrollY: number;
    scrollX: number;
    openPanels: string[];
    activeTab: 'properties' | 'data' | 'temp';
  };
  navigation: {
    route: 'list' | 'builder' | 'demo';
    historyStack: string[];
  };
  workflow: {
    currentStep: 1 | 2 | 3 | 4 | 5;
    stepCompletion: Record<1 | 2 | 3 | 4 | 5, boolean>;
  };
  selection: {
    selectedWidgetIds: string[];
  };
  draft: DashboardDraft;
  temp: {
    calculatorInputs: Record<string, CalculatorTempState>;
    scratchNotes: string;
  };
  permissions: {
    role: 'viewer' | 'editor' | 'admin';
    capabilities: Capability[];
    downgradedFrom?: Role;
    reason?: string;
  };
  pendingActions: PendingAction[];
  meta: {
    deviceId: string;
    deviceLabel: string;
    lastActiveAt: number;
    revision: number;
    unsavedChangeCount: number;
    lamportClock: number;
    fieldVersions: Record<string, VersionStamp>;
  };
}
```

### `SyncOperation` (`shared/src/sync.ts`)

```ts
export interface SyncOperation {
  opId: string;
  docId: string;
  userId: string;
  deviceId: string;
  deviceLabel: string;
  lamport: number;
  baseLamport: number; // Field version last observed by sender
  fieldPath: string;   // e.g. "draft.title", "draft.widget.w-1", "temp.calculator.w-3"
  value: unknown;
  idempotencyKey: string;
  timestamp: number;
}
```

---

## 6. Sync & Conflict-Resolution Design

### Algorithm
1. **Per-Field Version Tracking & Lamport Clocks:** Every device maintains a monotonic `lamportClock` and a `fieldVersions[fieldPath]` map storing `{ lamport, deviceId, updatedAt }`.
2. **Operation Emission & Idempotency:** Each edit produces a `SyncOperation` with `baseLamport = fieldVersions[fieldPath]?.lamport ?? 0` and a unique `idempotencyKey`. Operations persist to IndexedDB first, then ship over WebSocket (with HTTP `POST /api/sync/ops` fallback). The SQLite `operations` table enforces `UNIQUE(idempotency_key)` using `INSERT OR IGNORE`, guaranteeing safe retries.
3. **Auto-Merge for Non-Overlapping Edits:** Because operations target granular `fieldPath` keys (`draft.title`, `draft.description`, `draft.dataSourceId`, `draft.widget.<id>`, `temp.calculator.<id>`, `workflow.currentStep`), concurrent edits to *different* fields or *different* widgets merge cleanly with zero user interruption.
4. **Conflict Detection on Overlapping Edits:** In `mergeRemoteOperation(localState, op)`, if `op.deviceId !== localState.meta.deviceId`, `localStamp.deviceId !== op.deviceId`, `op.baseLamport < localStamp.lamport`, and `localValue !== op.value`, the engine preserves local state and emits a `ConflictItem` into the **Conflict Merge UI** (`Keep Mine`, `Use Theirs`, or `Custom Merge`).
5. **Reconnect Replay:** Clients track `lastSeq` per user and request missed operations (`sinceSeq`) via `sync:replay_request` or `GET /api/sync/ops` on every reconnect.

### Trade-Offs & Alternatives Considered
- **Why Field-Level Operational Sync + Lamport Clocks instead of Full CRDTs (Yjs / Automerge)?** Full CRDTs excel at character-by-character collaborative text editing, but introduce large binary state vectors, opaque storage payloads, and automatic silent merges when two users intentionally change a dashboard title or KPI target differently. For structured form/wizard/widget state, explicit **field-level versioning + interactive conflict UI** keeps snapshots human-readable JSON, makes schema migration (`v1 -> v2`) trivial, and surfaces business-meaningful conflicts to the user instead of silently picking a winner via Last-Write-Wins (LWW).
- **Edge Cases Handled:** Same-device multi-tab edits use `BroadcastChannel` instead of conflicting; duplicate retries hit `idempotency_key` deduplication; corrupted snapshots fail closed into safe fallback recovery; role downgrades are checked server-side on every op and snapshot restore.

---

## 7. Tech Stack & Why

- **React 19 + TypeScript + Vite:** Fast local dev experience, strict compile-time safety across shared types, and clean SPA bundling.
- **Zustand:** Lightweight store with synchronous `getState()` access for `beforeunload` and `visibilitychange` handlers without React re-render overhead.
- **Dexie (IndexedDB):** Clean Promise API over IndexedDB for durable multi-megabyte local snapshots and persistent offline operation queues.
- **Hand-Written Service Worker (`sw.js`):** Zero-dependency offline app-shell caching with explicit `/api/` and `/ws` bypass.
- **Node.js + Express + `ws` + `better-sqlite3`:** Single-process local backend requiring zero external cloud databases or paid services, with synchronous ACID SQLite transactions for idempotent operation logs and publish runs.
- **Vitest + Playwright:** Fast unit/API integration tests plus real dual-`BrowserContext` E2E verification simulating independent devices.

---

## 8. Getting Started

### Prerequisites
- **Node.js** `>= 20` (tested on Node `v24.13.0`) and **npm** `>= 10`.

### Setup, Seed & Run

**One-click Windows launcher (any machine):** double-click `run-statesync.bat` in the project root (automatically installs dependencies, builds `@statesync/shared`, seeds SQLite on first run, and launches both servers + browser).

Or run manually from a terminal:

```bash
# 1. Install dependencies, build @statesync/shared, and seed demo users & dashboards
npm run setup

# 2. Start both the Express/WS server (port 3001) and Vite client (port 5173)
npm run dev
```

Open `http://localhost:5173` in your browser. (Optional: copy `.env.example` to `.env` to customize ports or stale threshold.)

### Seeded Demo Accounts

| Role | Email | Password | Capabilities |
| --- | --- | --- | --- |
| **Editor** | `editor@statesync.dev` | `demo1234` | Read, edit, sync mutations, publish |
| **Viewer** | `viewer@statesync.dev` | `demo1234` | Read-only (mutations & publish blocked with `403`) |
| **Admin** | `admin@statesync.dev` | `demo1234` | All editor capabilities + manage user roles |

### Running Tests & Checks

```bash
npm test          # Vitest unit & server integration tests
npm run test:e2e  # Playwright E2E suite (two independent browser contexts)
npm run typecheck # Strict TypeScript checks across shared, server, client
npm run lint      # ESLint checks
npm run build     # Production build of shared, server, and client
```

---

## 9. Step-by-Step Demo Script (2–3 Minutes)

1. **Sign In & Edit on Laptop A (0:00–0:45):**
   - Open `http://localhost:5173` and click **Maya Lin (Editor)**.
   - Click **Open Builder** on *Q4 Executive Revenue Board*.
   - Change the title to `"Q4 Board — Laptop Draft"`, click **Step 3 (Configure)**, enter `15000` in the **Aggregation Calculator** scratch input, and click **+ Add & Compute** to see the intermediate calculation update.
   - Click **Simulate Offline** in the topbar (badge switches to `OFFLINE`).
2. **Cross-Device Recovery on Tablet B (0:45–1:25):**
   - Open a second browser profile/incognito window at `http://localhost:5173` and sign in as **Maya Lin (Editor)** (or click **Two-Device Demo** in the topbar for a single-screen side-by-side view).
   - Observe the **Resume From Another Device** modal stating the exact dashboard title, `Step 3 (Configure Widgets)`, unsaved changes, and source device.
   - Click **Resume Exact State** — Step 3, widgets, and the Calculator's `15,000` scratch adjustment appear intact.
3. **Concurrent Conflict & Merge UI (1:25–2:00):**
   - While Laptop A is still offline, change its dashboard title to `"Laptop Concurrent Title"`.
   - On Tablet B (online), change the title to `"Tablet Concurrent Title"`.
   - Click **Go Online** on Laptop A — the queued operation replays, conflict detection fires, and the **Sync Conflict Detected** modal lets you click **Keep Mine**, **Use Theirs**, or **Apply Merge**.
4. **Idempotent Publish & Role Downgrade (2:00–2:45):**
   - Click **Step 5 (Publish)** -> click **Simulate Interrupt Mid-Publish** -> observe the action paused at `preparing` with its `idempotencyKey` -> click **Resume / Retry Publish (Idempotent)** to complete cleanly.
   - Open **Dev Panel -> Simulators**, click **Set viewer**, reload or switch tabs, and verify the restored dashboard switches to read-only with a clear permission explanation banner.

---

## 10. Testing Strategy & Results

- **Unit & Server Integration (`vitest`):**
  - `tests/unit/mergeAndConflict.test.ts` (4 tests): non-overlapping field auto-merge, distinct-widget auto-merge, same-field concurrent conflict detection, same-device no-conflict invariant.
  - `tests/unit/snapshotMigration.test.ts` (3 tests): `v1 -> v2` migration, corrupted/incompatible schema fallback, configurable stale-state detection.
  - `tests/unit/operationQueue.test.ts` (2 tests): SQLite operation idempotency deduplication, ordered `sinceSeq` replay, `403` RBAC rejection for `viewer`.
  - `tests/unit/publishIdempotency.test.ts` (1 test): mid-publish interruption (`202`), safe resume with same `idempotencyKey`, duplicate retry returning `idempotentReplay: true` without incrementing `publishedVersion`.
  - **Observed result:** `4 test files passed, 10 tests passed`.
- **End-to-End (`playwright` with two separate `BrowserContext`s):**
  - `tests/e2e/statesync.spec.ts` (5 tests): (a) Laptop A -> offline -> Tablet B resume modal; (b) concurrent same-field conflict & custom merge resolution; (c) real network offline (`context.setOffline(true)`) queuing & automatic reconnect sync; (d) tab close & reopen exact state restoration; (e) admin role downgrade restoring read-only mode.
  - **Observed result:** `5 passed` (Chromium).

---

## 11. Project Structure

```text
statesync-web/
├── .env.example
├── .gitignore
├── .prettierrc
├── eslint.config.mjs
├── package.json
├── playwright.config.ts
├── run-statesync.bat
├── tsconfig.base.json
├── vitest.config.ts
├── README.md
├── docs/
│   ├── StateSync-Web-SNH26.pptx
│   ├── statesync-demo.mp4
│   └── screenshots/
├── presentation/
│   ├── StateSync_Web_SNH26_Presentation.pptx
│   ├── StateSync_Web_SNH26_Presentation.pdf
│   ├── generate_presentation.py
│   ├── README.md
│   └── assets/screenshots/
├── video-project/
│   ├── config/segments.json
│   ├── scenes/
│   ├── voiceovers/
│   ├── subtitles/
│   ├── assets/
│   └── output/statesync-3min-demo.mp4
├── shared/
│   └── src/
│       ├── dataSources.ts
│       ├── index.ts
│       ├── sessionState.ts
│       ├── sync.ts
│       └── types.ts
├── server/
│   └── src/
│       ├── app.ts
│       ├── auth.ts
│       ├── config.ts
│       ├── db.ts
│       ├── index.ts
│       ├── seed.ts
│       └── sync.ts
├── client/
│   ├── index.html
│   ├── vite.config.ts
│   ├── public/
│   │   └── sw.js
│   └── src/
│       ├── App.tsx
│       ├── main.tsx
│       ├── styles.css
│       ├── api/client.ts
│       ├── components/
│       │   ├── ConflictModal.tsx
│       │   ├── DeveloperPanel.tsx
│       │   ├── LoginView.tsx
│       │   ├── ResumeModal.tsx
│       │   ├── TwoDeviceDemo.tsx
│       │   ├── WidgetRenderer.tsx
│       │   └── WizardBuilder.tsx
│       ├── hooks/useSessionCapture.ts
│       ├── storage/localStore.ts
│       ├── store/useAppStore.ts
│       └── sync/
│           ├── syncEngine.ts
│           └── tabSync.ts
└── tests/
    ├── unit/
    │   ├── mergeAndConflict.test.ts
    │   ├── operationQueue.test.ts
    │   ├── publishIdempotency.test.ts
    │   └── snapshotMigration.test.ts
    └── e2e/
        └── statesync.spec.ts
```

---

## 12. Security & Privacy Notes

- Passwords are salted with 16 random bytes and hashed via `crypto.scryptSync` and verified with `crypto.timingSafeEqual`.
- Session tokens are 32 random bytes stored only as SHA-256 digests (`token_hash`) in SQLite with configurable TTL (`SESSION_TTL_HOURS`).
- RBAC capabilities are enforced server-side on all dashboard endpoints and WebSocket/HTTP sync mutations (`403` on unauthorized edits or publishes), and snapshot restores always re-apply the user's live DB role.
- Seeded demo accounts (`demo1234`) exist strictly for local hackathon demonstration; no secrets, `.env` files, or `.db` files are committed to Git.

---

## 13. Known Limitations & Future Work

- **String-Level Merge Granularity:** Concurrent edits to the same string field (like `draft.title`) trigger a merge modal rather than character-level CRDT merging. Adding an optional CRDT text adapter for long-form descriptions is a natural next step.
- **Single-User Cross-Device Focus:** Real-time WebSocket sync broadcasts across devices belonging to the authenticated user; multi-user team collaboration on shared dashboards would extend `broadcastOps` to collaborator ACLs.
- **Snapshot Retention:** Only the latest snapshot per `(user_id, doc_id)` is stored on the server alongside the full append-only `operations` log; adding periodic snapshot checkpoints for time-travel rollback is straightforward.

---

## 14. Author

- **Name:** `[YOUR NAME]`
- **College:** `[YOUR COLLEGE]`
- **Event:** SNH'26 Submission — Individual Entry (`SNH-WD-01`)
