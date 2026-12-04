import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire('C:\\Users\\saket\\OneDrive\\Desktop\\statesync-web\\package.json');
const { chromium } = require('@playwright/test');

const VIDEO_PROJ_ROOT = path.resolve(import.meta.dirname, '..');
const REPO_ROOT = path.resolve(VIDEO_PROJ_ROOT, '..');
const FOOTAGE_DIR = path.join(VIDEO_PROJ_ROOT, 'assets', 'footage');
const RAW_DIR = path.join(os.tmpdir(), 'statesync-video-raw');
const FFMPEG_BIN =
  'C:\\Users\\saket\\AppData\\Local\\Programs\\Python\\Python311\\Lib\\site-packages\\imageio_ffmpeg\\binaries\\ffmpeg-win-x86_64-v9.0.2.exe';

fs.mkdirSync(FOOTAGE_DIR, { recursive: true });
fs.mkdirSync(RAW_DIR, { recursive: true });

async function convertWebmToMp4(webmPath, mp4Path, targetDurationSec) {
  await new Promise((resolve, reject) => {
    const args = [
      '-y',
      '-i',
      webmPath,
      '-an',
      '-vf',
      `scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:color=0x0f172a,fps=30,tpad=stop_mode=clone:stop_duration=20`,
      '-t',
      String(targetDurationSec),
      '-c:v',
      'libx264',
      '-preset',
      'fast',
      '-crf',
      '20',
      '-pix_fmt',
      'yuv420p',
      mp4Path,
    ];
    const proc = spawn(FFMPEG_BIN, args, { stdio: 'inherit' });
    proc.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited with code ${code}`));
    });
  });
}

async function maskCredentialsOnLogin(page) {
  await page.evaluate(() => {
    // Hide the helper line showing demo password so no password ever appears on screen
    const spans = Array.from(document.querySelectorAll('span'));
    for (const el of spans) {
      if (el.children.length === 0 && el.textContent && el.textContent.includes('password:')) {
        el.textContent = 'Quick Demo Role Accounts';
      }
    }
  });
}

async function handleResumeModal(page, action = 'discard') {
  const modal = page.getByTestId('resume-modal');
  const appeared = await modal
    .waitFor({ state: 'visible', timeout: 2200 })
    .then(() => true)
    .catch(() => false);
  if (appeared) {
    const btn = action === 'confirm' ? 'confirm-resume-btn' : 'discard-resume-btn';
    await page.getByTestId(btn).click();
    await modal.waitFor({ state: 'hidden', timeout: 3000 }).catch(() => {});
  }
}

async function finalizeRecording(ctx, page, filename, targetDurationSec) {
  const video = page.video();
  await ctx.close();
  if (!video) throw new Error(`No video captured for ${filename}`);
  const srcPath = await video.path();
  const destMp4 = path.join(FOOTAGE_DIR, filename);
  await convertWebmToMp4(srcPath, destMp4, targetDurationSec);
  fs.unlinkSync(srcPath);
  console.log(`Captured authentic 1080p footage: ${filename}`);
}

const dev = spawn('npm.cmd', ['run', 'dev'], { cwd: REPO_ROOT, stdio: 'pipe', shell: true });

await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('Dev server timeout')), 45000);
  const poll = setInterval(async () => {
    try {
      const [r1, r2] = await Promise.all([
        fetch('http://localhost:5173'),
        fetch('http://localhost:3001/api/health'),
      ]);
      if (r1.ok && r2.ok) {
        clearInterval(poll);
        clearTimeout(timer);
        resolve();
      }
    } catch {
      // Wait for server startup
    }
  }, 500);
});

const browser = await chromium.launch();

try {
  // Reset editor role cleanly before recording
  const adminRes = await fetch('http://localhost:3001/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@statesync.dev', password: 'demo1234', deviceId: 'rec-admin' }),
  });
  const { token: adminToken } = await adminRes.json();
  await fetch('http://localhost:3001/api/users/user-editor/role', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ role: 'editor' }),
  });

  // SEGMENT 3 (25s): Login screen (roles), Dashboard overview, Create New Dashboard
  {
    const ctx = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      recordVideo: { dir: RAW_DIR, size: { width: 1920, height: 1080 } },
    });
    await ctx.addInitScript(() => {
      localStorage.setItem('statesync_device_id', 'rec-laptop-a');
      localStorage.setItem('statesync_device_label', 'Laptop A');
    });
    const page = await ctx.newPage();
    await page.goto('http://localhost:5173');
    await maskCredentialsOnLogin(page);
    await page.waitForTimeout(4500);
    // Highlight hover over quick role buttons
    await page.getByRole('button', { name: /Jordan Patel/i }).hover();
    await page.waitForTimeout(1800);
    await page.getByRole('button', { name: /Elena Rostova/i }).hover();
    await page.waitForTimeout(1800);
    await page.getByRole('button', { name: /Maya Lin/i }).click();

    await page.waitForSelector('[data-testid="new-dashboard-btn"]');
    await handleResumeModal(page, 'discard');
    await page.waitForTimeout(4500);

    // Create a brand-new dashboard to demonstrate creation
    await page.getByTestId('new-dashboard-btn').click();
    await page.waitForSelector('[data-testid="wizard-step-1"]');
    await page.waitForTimeout(4500);
    await finalizeRecording(ctx, page, 'seg3-login-dashboard.mp4', 25);
  }

  // SEGMENT 4 (30s): 5-Step Dashboard Builder (Data Source -> Add Widgets -> Configure -> Review -> Publish)
  {
    const ctx = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      recordVideo: { dir: RAW_DIR, size: { width: 1920, height: 1080 } },
    });
    await ctx.addInitScript(() => {
      localStorage.setItem('statesync_device_id', 'rec-laptop-a');
      localStorage.setItem('statesync_device_label', 'Laptop A');
    });
    const page = await ctx.newPage();
    await page.goto('http://localhost:5173');
    await maskCredentialsOnLogin(page);
    await page.getByRole('button', { name: /Maya Lin/i }).click();
    await page.waitForSelector('[data-testid="open-dash-dash-q4-exec"]');
    await handleResumeModal(page, 'discard');
    await page.getByTestId('new-dashboard-btn').click();
    await page.waitForSelector('[data-testid="select-ds-sales-q4"]');
    await page.waitForTimeout(2000);

    // Step 1: Choose Data Source
    await page.getByTestId('select-ds-sales-q4').click();
    await page.waitForTimeout(2500);

    // Step 2: Add Widgets
    await page.getByTestId('wizard-step-2').click();
    await page.waitForTimeout(1000);
    await page.getByTestId('add-widget-kpi').click();
    await page.waitForTimeout(900);
    await page.getByTestId('add-widget-chart').click();
    await page.waitForTimeout(900);
    await page.getByTestId('add-widget-calculator').click();
    await page.waitForTimeout(2000);

    // Step 3: Configure & Temp Calculation
    await page.getByTestId('wizard-step-3').click();
    await page.waitForTimeout(1500);
    await page.getByLabel('Calculator scratch input').fill('15000');
    await page.waitForTimeout(1000);
    await page.getByRole('button', { name: '+ Add & Compute' }).click();
    await page.waitForTimeout(3000);

    // Step 4: Review
    await page.getByTestId('wizard-step-4').click();
    await page.waitForTimeout(3500);

    // Step 5: Publish
    await page.getByTestId('wizard-step-5').click();
    await page.waitForTimeout(1500);
    await page.getByTestId('publish-btn').click();
    await page.waitForTimeout(4000);

    await finalizeRecording(ctx, page, 'seg4-wizard-builder.mp4', 30);
  }

  // SEGMENT 5 (30s): Offline Editing, Queueing, Reconnect & Cross-Device Recovery (Resume Modal)
  {
    const ctx = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      recordVideo: { dir: RAW_DIR, size: { width: 1920, height: 1080 } },
    });
    await ctx.addInitScript(() => {
      localStorage.setItem('statesync_device_id', 'rec-laptop-offline');
      localStorage.setItem('statesync_device_label', 'Laptop A');
    });
    const page = await ctx.newPage();
    await page.goto('http://localhost:5173');
    await maskCredentialsOnLogin(page);
    await page.getByRole('button', { name: /Maya Lin/i }).click();
    await page.waitForSelector('[data-testid="open-dash-dash-q4-exec"]');
    await handleResumeModal(page, 'discard');
    await page.getByTestId('open-dash-dash-q4-exec').click();
    await page.getByTestId('wizard-step-3').click();
    await page.waitForTimeout(1500);

    // Switch to offline mode
    await page.getByTestId('simulate-offline-toggle').click();
    await page.waitForTimeout(2000);

    // Edit while offline (queues locally in IndexedDB)
    await page.getByLabel('Dashboard title').fill('Q4 Revenue — Offline Recovery Draft');
    await page.waitForTimeout(2000);
    await page.getByRole('button', { name: 'Scratchpad' }).click();
    await page.getByLabel('Temporary Analyst Notes').fill('Pending EMEA Q4 close figures');
    await page.waitForTimeout(2800);

    // Reconnect and sync queued edits
    await page.getByTestId('simulate-offline-toggle').click();
    await page.waitForTimeout(2800);

    // Now simulate opening on Tablet B to show Resume Modal recovery!
    const ctxTablet = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      recordVideo: { dir: RAW_DIR, size: { width: 1920, height: 1080 } },
    });
    await ctxTablet.addInitScript(() => {
      localStorage.setItem('statesync_device_id', 'rec-tablet-recover');
      localStorage.setItem('statesync_device_label', 'Tablet B');
    });
    const pageTablet = await ctxTablet.newPage();
    await pageTablet.goto('http://localhost:5173');
    await maskCredentialsOnLogin(pageTablet);
    await pageTablet.getByRole('button', { name: /Maya Lin/i }).click();
    await pageTablet.waitForSelector('[data-testid="resume-modal"]');
    await pageTablet.waitForTimeout(4500);
    await pageTablet.getByTestId('confirm-resume-btn').click();
    await pageTablet.waitForTimeout(3500);

    // Stitch Laptop offline part (18s) + Tablet recovery part (12s) cleanly via raw ffmpeg concat!
    const vidA = page.video();
    const vidB = pageTablet.video();
    await ctx.close();
    await ctxTablet.close();
    const pathA = await vidA.path();
    const pathB = await vidB.path();
    const mp4A = path.join(RAW_DIR, 'seg5_a.mp4');
    const mp4B = path.join(RAW_DIR, 'seg5_b.mp4');
    await convertWebmToMp4(pathA, mp4A, 18);
    await convertWebmToMp4(pathB, mp4B, 12);
    const listPath = path.join(RAW_DIR, 'seg5_list.txt');
    fs.writeFileSync(
      listPath,
      `file '${mp4A.replace(/\\/g, '/')}'\nfile '${mp4B.replace(/\\/g, '/')}'\n`,
    );
    await new Promise((resolve, reject) => {
      const p = spawn(
        FFMPEG_BIN,
        ['-y', '-f', 'concat', '-safe', '0', '-i', listPath, '-c', 'copy', path.join(FOOTAGE_DIR, 'seg5-offline-recovery.mp4')],
        { stdio: 'inherit' },
      );
      p.on('exit', (c) => (c === 0 ? resolve() : reject(new Error(`seg5 concat failed ${c}`))));
    });
    fs.unlinkSync(pathA);
    fs.unlinkSync(pathB);
    console.log('Captured authentic 1080p footage: seg5-offline-recovery.mp4');
  }

  // SEGMENT 6 (30s): Two-Device Synchronization (Laptop A + Tablet B side by side)
  {
    const ctx = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      recordVideo: { dir: RAW_DIR, size: { width: 1920, height: 1080 } },
    });
    await ctx.addInitScript(() => {
      localStorage.setItem('statesync_device_id', 'rec-two-dev');
      localStorage.setItem('statesync_device_label', 'Demo Console');
    });
    const page = await ctx.newPage();
    await page.goto('http://localhost:5173');
    await maskCredentialsOnLogin(page);
    await page.getByRole('button', { name: /Maya Lin/i }).click();
    await page.waitForSelector('[data-testid="nav-two-device-demo"]');
    await handleResumeModal(page, 'discard');
    await page.getByTestId('nav-two-device-demo').click();
    await page.waitForSelector('[data-testid="demo-pane-laptop"]');
    await page.waitForTimeout(3500);

    // Live sync edit from Laptop A -> Tablet B
    await page.locator('#demo-notes-laptop').fill('Live WS sync active');
    await page.waitForTimeout(3500);

    // Laptop A goes offline, both edit Title -> reconnect triggers conflict UI
    await page.getByTestId('demo-offline-laptop').click();
    await page.waitForTimeout(2000);
    await page.locator('#demo-title-laptop').fill('Q4 Revenue — Laptop A Edit');
    await page.waitForTimeout(2500);
    await page.locator('#demo-title-tablet').fill('Q4 Revenue — Tablet B Edit');
    await page.waitForTimeout(3000);

    // Reconnect Laptop A -> conflict detected -> Keep Mine
    await page.getByTestId('demo-offline-laptop').click();
    await page.waitForTimeout(3500);
    const keepMine = page.getByRole('button', { name: 'Keep Mine' }).first();
    if (await keepMine.isVisible().catch(() => false)) {
      await keepMine.click();
    }
    await page.waitForTimeout(3500);
    await finalizeRecording(ctx, page, 'seg6-two-device-sync.mp4', 30);
  }

  // SEGMENT 7 (20s): Developer Panel, Session Snapshots, Publishing Version & RBAC
  {
    const ctx = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      recordVideo: { dir: RAW_DIR, size: { width: 1920, height: 1080 } },
    });
    await ctx.addInitScript(() => {
      localStorage.setItem('statesync_device_id', 'rec-dev-sec');
      localStorage.setItem('statesync_device_label', 'Laptop A');
    });
    const page = await ctx.newPage();
    await page.goto('http://localhost:5173');
    await maskCredentialsOnLogin(page);
    await page.getByRole('button', { name: /Maya Lin/i }).click();
    await page.waitForSelector('[data-testid="open-dash-dash-q4-exec"]');
    await handleResumeModal(page, 'discard');
    await page.getByTestId('open-dash-dash-q4-exec').click();
    await page.waitForTimeout(1200);

    // Open Dev Panel -> Snapshot JSON
    await page.getByTestId('toggle-dev-panel').click();
    await page.waitForTimeout(3800);

    // Switch to Op Queue tab briefly
    await page.getByRole('button', { name: /Op Queue/i }).click();
    await page.waitForTimeout(2200);

    // Go to Step 5 Publish to highlight version & idempotency
    await page.getByTestId('wizard-step-5').click();
    await page.waitForTimeout(2800);

    // Simulators -> Set viewer to show RBAC read-only mode
    await page.getByRole('button', { name: 'Simulators' }).click();
    await page.waitForTimeout(1200);
    await page.getByTestId('sim-role-viewer').click();
    await page.waitForTimeout(2000);
    await page.getByTestId('toggle-dev-panel').click();
    await page.waitForTimeout(4000);

    // Restore editor role cleanly
    await page.getByTestId('toggle-dev-panel').click();
    await page.getByTestId('sim-role-editor').click();
    await finalizeRecording(ctx, page, 'seg7-dev-security.mp4', 20);
  }
} catch (err) {
  console.error('Recording failed:', err);
  process.exitCode = 1;
} finally {
  await browser.close().catch(() => {});
  if (process.platform === 'win32') {
    spawn('taskkill', ['/pid', String(dev.pid), '/f', '/t']);
  } else {
    dev.kill('SIGTERM');
  }
  try {
    fs.rmSync(RAW_DIR, { recursive: true, force: true });
  } catch {
    // Ignore locked temp files on Windows
  }
}
