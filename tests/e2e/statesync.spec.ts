import {
  expect,
  test,
  type APIRequestContext,
  type Browser,
  type BrowserContext,
  type Page,
} from '@playwright/test';

async function setupDeviceContext(
  browser: Browser,
  deviceId: string,
  deviceLabel: string,
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext();
  await context.addInitScript(
    ({ id, label }) => {
      localStorage.setItem('statesync_device_id', id);
      localStorage.setItem('statesync_device_label', label);
    },
    { id: deviceId, label: deviceLabel },
  );
  const page = await context.newPage();
  return { context, page };
}

async function loginEditor(page: Page) {
  await page.goto('/');
  await page.getByLabel('Email').fill('editor@statesync.dev');
  await page.getByLabel('Password').fill('demo1234');
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page.getByRole('heading', { name: 'Your Dashboards' })).toBeVisible();
}

async function dismissResumeIfVisible(page: Page) {
  const modal = page.getByTestId('resume-modal');
  if (await modal.isVisible({ timeout: 1500 }).catch(() => false)) {
    await page.getByTestId('discard-resume-btn').click();
    await expect(modal).toBeHidden();
  }
}

async function ensureEditorRole(request: APIRequestContext) {
  const loginRes = await request.post('http://localhost:3001/api/auth/login', {
    data: { email: 'admin@statesync.dev', password: 'demo1234', deviceId: 'e2e-admin' },
  });
  const { token } = (await loginRes.json()) as { token: string };
  await request.patch('http://localhost:3001/api/users/user-editor/role', {
    headers: { Authorization: `Bearer ${token}` },
    data: { role: 'editor' },
  });
}

test.describe('StateSync Web E2E', () => {
  test.beforeEach(async ({ request }) => {
    await ensureEditorRole(request);
  });

  test.afterAll(async ({ request }) => {
    await ensureEditorRole(request);
  });

  test('(a) Laptop A edits, goes offline, Tablet B opens and sees resume prompt', async ({
    browser,
  }) => {
    const laptop = await setupDeviceContext(browser, 'e2e-laptop-a', 'Laptop A');
    const tablet = await setupDeviceContext(browser, 'e2e-tablet-b', 'Tablet B');

    try {
      await loginEditor(laptop.page);
      await dismissResumeIfVisible(laptop.page);

      await laptop.page.getByTestId('open-dash-dash-q4-exec').click();
      await laptop.page.getByLabel('Dashboard title').fill('Q4 Laptop Recovery Board');
      await laptop.page.getByTestId('wizard-step-3').click();

      // Add a temporary calculation on the Calculator widget
      await laptop.page.getByLabel('Calculator scratch input').fill('15000');
      await laptop.page.getByRole('button', { name: '+ Add & Compute' }).click();

      // Wait for debounced snapshot push
      await laptop.page.waitForTimeout(700);

      // Laptop A goes offline
      await laptop.page.getByTestId('simulate-offline-toggle').click();
      await expect(laptop.page.getByTestId('sync-status-badge')).toContainText('OFFLINE');

      // Tablet B opens and logs in -> sees Resume modal with Laptop A's state
      await loginEditor(tablet.page);
      const modal = tablet.page.getByTestId('resume-modal');
      await expect(modal).toBeVisible();
      await expect(modal).toContainText('Q4 Laptop Recovery Board');
      await expect(modal).toContainText('Step 3');
      await expect(modal).toContainText('Laptop A');

      await tablet.page.getByTestId('confirm-resume-btn').click();
      await expect(modal).toBeHidden();
      await expect(tablet.page.getByLabel('Dashboard title')).toHaveValue(
        'Q4 Laptop Recovery Board',
      );
      await expect(tablet.page.getByTestId('wizard-step-3')).toHaveClass(/active/);
    } finally {
      await laptop.context.close();
      await tablet.context.close();
    }
  });

  test('(b) Same field edited on both devices produces conflict and resolves cleanly', async ({
    browser,
  }) => {
    const laptop = await setupDeviceContext(browser, 'e2e-conf-laptop', 'Laptop A');
    const tablet = await setupDeviceContext(browser, 'e2e-conf-tablet', 'Tablet B');

    try {
      await loginEditor(laptop.page);
      await dismissResumeIfVisible(laptop.page);
      await laptop.page.getByTestId('open-dash-dash-q4-exec').click();

      await loginEditor(tablet.page);
      await dismissResumeIfVisible(tablet.page);
      await tablet.page.getByTestId('open-dash-dash-q4-exec').click();

      // Laptop goes offline and edits title
      await laptop.page.getByTestId('simulate-offline-toggle').click();
      await laptop.page.getByLabel('Dashboard title').fill('Laptop Concurrent Title');

      // Tablet stays online and edits the same title field
      await tablet.page.getByLabel('Dashboard title').fill('Tablet Concurrent Title');
      await tablet.page.waitForTimeout(600);

      // Laptop comes back online -> replays queued op -> conflict modal opens
      await laptop.page.getByTestId('simulate-offline-toggle').click();
      const conflictModal = tablet.page.getByTestId('conflict-modal');
      await expect(conflictModal).toBeVisible({ timeout: 8000 });

      await tablet.page.getByTestId('custom-merge-input').fill('Merged Final Title');
      await tablet.page.getByTestId('resolve-custom-merge').click();
      await expect(conflictModal).toBeHidden();
      await expect(tablet.page.getByLabel('Dashboard title')).toHaveValue('Merged Final Title');
    } finally {
      await laptop.context.close();
      await tablet.context.close();
    }
  });

  test('(c) Offline edits queue locally and sync automatically on reconnect', async ({
    browser,
  }) => {
    const laptop = await setupDeviceContext(browser, 'e2e-offline-laptop', 'Laptop Offline Test');

    try {
      await loginEditor(laptop.page);
      await dismissResumeIfVisible(laptop.page);
      await laptop.page.getByTestId('open-dash-dash-q4-exec').click();

      // Real Playwright network offline mode
      await laptop.context.setOffline(true);
      await laptop.page.evaluate(() => window.dispatchEvent(new Event('offline')));
      await expect(laptop.page.getByTestId('sync-status-badge')).toContainText('OFFLINE');

      await laptop.page.getByLabel('Dashboard title').fill('Offline Synced Title');
      await expect(laptop.page.getByTestId('sync-status-badge')).toContainText('queued');

      // Reconnect network
      await laptop.context.setOffline(false);
      await laptop.page.evaluate(() => window.dispatchEvent(new Event('online')));

      await expect(laptop.page.getByTestId('sync-status-badge')).toContainText('ONLINE', {
        timeout: 8000,
      });
      await expect(laptop.page.getByTestId('sync-status-badge')).not.toContainText('queued');
    } finally {
      await laptop.context.close();
    }
  });

  test('(d) Closing and reopening browser tab restores exact wizard state', async ({
    browser,
  }) => {
    const ctx = await setupDeviceContext(browser, 'e2e-reopen-dev', 'Reopen Laptop');

    try {
      await loginEditor(ctx.page);
      await dismissResumeIfVisible(ctx.page);
      await ctx.page.getByTestId('open-dash-dash-q4-exec').click();

      await ctx.page.getByLabel('Dashboard title').fill('Persisted Across Close');
      await ctx.page.getByTestId('wizard-step-4').click();
      await ctx.page.getByRole('button', { name: 'Scratchpad' }).click();
      await ctx.page.getByLabel('Temporary Analyst Notes').fill('Check Q4 margin before publish');
      await ctx.page.waitForTimeout(700);

      // Simulate closing tab and opening a new browser tab/session
      await ctx.page.close();
      const reopenedPage = await ctx.context.newPage();
      await reopenedPage.goto('/');

      const modal = reopenedPage.getByTestId('resume-modal');
      await expect(modal).toBeVisible();
      await expect(modal).toContainText('Persisted Across Close');
      await expect(modal).toContainText('Step 4');

      await reopenedPage.getByTestId('confirm-resume-btn').click();
      await expect(modal).toBeHidden();
      await expect(reopenedPage.getByLabel('Dashboard title')).toHaveValue('Persisted Across Close');
      await expect(reopenedPage.getByTestId('wizard-step-4')).toHaveClass(/active/);
      await expect(reopenedPage.getByLabel('Temporary Analyst Notes')).toHaveValue(
        'Check Q4 margin before publish',
      );
    } finally {
      await ctx.context.close();
    }
  });

  test('(e) Downgraded role restores session in read-only mode with explanation', async ({
    browser,
    request,
  }) => {
    const laptop = await setupDeviceContext(browser, 'e2e-role-laptop', 'Laptop Editor');
    const tablet = await setupDeviceContext(browser, 'e2e-role-tablet', 'Tablet Downgraded');

    try {
      await loginEditor(laptop.page);
      await dismissResumeIfVisible(laptop.page);
      await laptop.page.getByTestId('open-dash-dash-q4-exec').click();
      await laptop.page.getByLabel('Dashboard title').fill('Pre-Downgrade Board');
      await laptop.page.waitForTimeout(700);

      // Admin downgrades editor@statesync.dev to viewer
      const adminLogin = await request.post('http://localhost:3001/api/auth/login', {
        data: { email: 'admin@statesync.dev', password: 'demo1234', deviceId: 'e2e-admin' },
      });
      const { token: adminToken } = (await adminLogin.json()) as { token: string };
      await request.patch('http://localhost:3001/api/users/user-editor/role', {
        headers: { Authorization: `Bearer ${adminToken}` },
        data: { role: 'viewer' },
      });

      await loginEditor(tablet.page);
      const modal = tablet.page.getByTestId('resume-modal');
      await expect(modal).toBeVisible();
      await tablet.page.getByTestId('confirm-resume-btn').click();

      await expect(tablet.page.getByTestId('permission-notice')).toContainText('read-only');
      await expect(tablet.page.getByLabel('Dashboard title')).toBeDisabled();
    } finally {
      await laptop.context.close();
      await tablet.context.close();
    }
  });
});
