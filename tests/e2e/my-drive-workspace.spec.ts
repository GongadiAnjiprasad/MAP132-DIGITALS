import { test, expect } from '@playwright/test';

test('Workspace opens as a private multi-page mini-site with Home, My Drive and Agent Health', async ({ page }) => {
  await page.route('**/api/admin/session', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ authenticated: true })
  }));
  await page.route('**/api/my-drive/session', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ connected: false, expiresAt: null })
  }));
  await page.route('**/api/agent-monitor/status', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({
      lastCheck: { checkedAt: '2026-12-04T08:00:00.000Z', checks: [
        { path: '/', ok: true }, { path: '/robots.txt', ok: true }, { path: '/sitemap.xml', ok: true }
      ], findings: [] },
      lastEnqueue: { status: 'queued' }, lastError: null
    })
  }));
  await page.route('**/api/agent-queue/status', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ available: false, dailyAgentNeuronCap: 0, reservedNeuronsToday: 0, counts: {} })
  }));
  await page.route('**/api/agent-queue/tasks?**', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ tasks: [] })
  }));
  await page.goto('/workspace.html');
  await expect(page.locator('[data-workspace-page="home"]')).toBeVisible();
  await expect(page.locator('#workspaceHomePage')).toBeVisible();
  await expect(page.locator('#workspaceHomePage .workspace-home-card')).toHaveCount(0);
  await expect(page.locator('#workspaceHomePage')).not.toContainText('My Drive');
  await expect(page.locator('#workspaceHomePage')).not.toContainText('Agent Health');
  await expect(page.locator('[data-resource-view="my-drive"]')).toBeVisible();
  await expect(page.locator('[data-resource-view="ai-command-center"]')).toBeVisible();
  await expect(page.locator('[data-resource-view="sounds"]')).toHaveCount(0);
  await expect(page.locator('[data-resource-view="fonts"]')).toHaveCount(0);
  await expect(page.locator('[data-resource-view="audio-stems"]')).toHaveCount(0);
  await expect(page.locator('[data-resource-panel="my-drive"]')).toBeHidden();
  await expect(page.locator('[data-resource-panel="ai-command-center"]')).toBeAttached();
  await expect(page.locator('[data-resource-panel="sounds"]')).toHaveCount(0);
  await expect(page.locator('[data-resource-panel="fonts"]')).toHaveCount(0);
  await expect(page.locator('[data-resource-panel="audio-stems"]')).toHaveCount(0);

  await page.locator('.workspace-page-nav [data-workspace-page="my-drive"]').click();
  await expect(page.locator('#myDrivePanel')).toBeVisible();
  await expect(page).toHaveURL(/workspacePage=my-drive/);
  await page.locator('.workspace-page-nav [data-workspace-page="agent-health"]').click();
  await expect(page.locator('#aiCommandCenterPanel')).toBeVisible();
  await expect(page).toHaveURL(/workspacePage=agent-health/);
  await page.goBack();
  await expect(page.locator('#myDrivePanel')).toBeVisible();
  await page.goBack();
  await expect(page.locator('#workspaceHomePage')).toBeVisible();
});

test('Agent Health displays evidence from the autonomous website monitor', async ({ page }) => {
  await page.route('**/api/admin/session', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ authenticated: true })
  }));
  await page.route('**/api/my-drive/session', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ connected: false, expiresAt: null })
  }));
  await page.route('**/api/agent-monitor/status', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({
      lastCheck: { checkedAt: '2026-12-04T08:00:00.000Z', checks: [
        { path: '/', ok: true }, { path: '/robots.txt', ok: true }, { path: '/sitemap.xml', ok: true }
      ], findings: ['Sample monitor finding'] },
      lastEnqueue: { status: 'queued' }, lastError: null
    })
  }));
  await page.route('**/api/agent-queue/status', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ available: false, dailyAgentNeuronCap: 0, reservedNeuronsToday: 0, counts: {} })
  }));
  await page.route('**/api/agent-queue/tasks?**', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ tasks: [] })
  }));
  await page.goto('/workspace.html?workspacePage=agent-health');
  await expect(page.locator('#agentMonitorTitle')).toHaveText('Autonomous website monitor');
  await expect(page.locator('#agentMonitorStatus')).toHaveText('CHECKED');
  await expect(page.locator('#agentMonitorSummary')).toContainText('3/3 endpoints healthy');
  await expect(page.locator('#agentMonitorSummary')).toContainText('queued');
  await expect(page.locator('#agentMonitorFindings')).toContainText('Sample monitor finding');
});

test('Signed-out users see inline Admin login and cannot access My Drive content', async ({ page }) => {
  await page.route('**/api/admin/session', route => route.fulfill({
    status: 401, contentType: 'application/json', body: JSON.stringify({ authenticated: false, error: 'Admin session required.' })
  }));
  await page.goto('/workspace.html');
  await page.locator('[data-resource-view="my-drive"]').click();
  await expect(page.locator('#myDriveGate')).toBeVisible();
  await expect(page.locator('#myDriveLoginForm')).toBeVisible();
  await expect(page.locator('#myDriveAdminPassword')).toHaveAttribute('type', 'password');
  await expect(page.locator('#myDriveLoginSubmit')).toHaveText('Login');
  await expect(page.locator('#myDriveContent')).toBeHidden();
  await expect(page.locator('#myDriveLogout')).toBeHidden();
  await expect(page.locator('#myDriveStatus')).toContainText('Admin password');
});

test('Inline Admin login persists the HttpOnly session cookie across real same-origin requests and Logout clears it', async ({ page }) => {
  const cookieValue = 'browser-session-regression-token';
  let loginRequests = 0;
  let sessionRequests = 0;
  let logoutRequests = 0;

  await page.route('**/api/admin/session', async route => {
    sessionRequests += 1;
    const cookie = route.request().headers()['cookie'] || '';
    const authenticated = cookie.split(';').some(part => part.trim() === 'map132_admin=' + cookieValue);
    await route.fulfill({
      status: authenticated ? 200 : 401,
      contentType: 'application/json',
      body: JSON.stringify({ authenticated })
    });
  });
  await page.route('**/api/admin/login', async route => {
    loginRequests += 1;
    const body = route.request().postDataJSON();
    if (body.password !== 'correct-password') {
      await route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ error: 'Incorrect admin password.' }) });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'Set-Cookie': 'map132_admin=' + cookieValue + '; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=28800' },
      body: JSON.stringify({ authenticated: true })
    });
  });
  await page.route('**/api/my-drive/session', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ connected: false, expiresAt: null })
  }));
  await page.route('**/api/admin/logout', async route => {
    logoutRequests += 1;
    const cookie = route.request().headers()['cookie'] || '';
    expect(cookie).toContain('map132_admin=' + cookieValue);
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'Set-Cookie': 'map132_admin=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0' },
      body: JSON.stringify({ signedOut: true })
    });
  });

  await page.goto('/workspace.html');
  await page.locator('[data-resource-view="my-drive"]').click();
  await page.locator('#myDriveAdminPassword').fill('correct-password');
  await page.locator('#myDriveLoginSubmit').click();

  await expect(page.locator('#myDriveContent')).toBeVisible();
  await expect(page.locator('#myDriveLoginForm')).toBeHidden();
  await expect(page.locator('#myDriveLogout')).toBeVisible();
  await expect.poll(async () => (await page.context().cookies()).some(cookie => cookie.name === 'map132_admin' && cookie.value === cookieValue && cookie.httpOnly && cookie.secure)).toBe(true);
  expect(loginRequests).toBe(1);
  expect(sessionRequests).toBeGreaterThanOrEqual(2);

  await page.locator('#myDriveLogout').click();
  await expect(page.locator('#myDriveContent')).toBeHidden();
  await expect(page.locator('#myDriveLoginForm')).toBeVisible();
  await expect(page.locator('#myDriveStatus')).toContainText('Logged out');
  await expect.poll(async () => (await page.context().cookies()).some(cookie => cookie.name === 'map132_admin' && cookie.value === '')).toBe(false);
  expect(logoutRequests).toBe(1);
});

test('A disconnected Google Drive session does not log out MAP132 Admin', async ({ page }) => {
  await page.route('**/api/admin/session', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ authenticated: true })
  }));
  await page.route('**/api/my-drive/session', route => route.fulfill({
    status: 401, contentType: 'application/json',
    body: JSON.stringify({ error: 'Google Drive session expired. Reconnect Google Drive.' })
  }));
  await page.goto('/workspace.html');
  await page.locator('[data-resource-view="my-drive"]').click();
  await expect(page.locator('#myDriveContent')).toBeVisible();
  await expect(page.locator('#myDriveLoginForm')).toBeHidden();
  await expect(page.locator('#myDriveLogout')).toBeVisible();
  await expect(page.locator('#myDriveConnect')).toHaveText('Connect Google Drive');
  await expect(page.locator('#myDriveStatus')).toContainText('You are logged in');
});

test('My Drive opens each category as a separate page and font details as a nested page', async ({ page }) => {
  const requests = [];
  await page.route('**/api/admin/session', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ authenticated: true })
  }));
  await page.route('**/api/my-drive/session', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ connected: true, expiresAt: Date.now() + 60000 })
  }));
  await page.route('**/api/my-drive/assets?**', async route => {
    requests.push(new URL(route.request().url()).searchParams.get('category'));
    const category = new URL(route.request().url()).searchParams.get('category');
    await route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({ assets: category === 'Fonts' ? [{
        id: 'font-123', name: 'sample-font.ttf', kind: 'font', category: 'Fonts', size: 1024,
        contentType: 'font/ttf', storedAt: '2026-11-12T10:00:00.000Z', licenseStatus: 'unverified'
      }] : [], cursor: null })
    });
  });
  await page.route('**/api/my-drive/assets/font-123/preview', route => route.fulfill({
    status: 200, contentType: 'font/ttf', body: ''
  }));
  await page.goto('/workspace.html');
  await page.locator('[data-resource-view="my-drive"]').click();
  await expect(page.locator('#myDriveContent')).toBeVisible();
  await expect(page.locator('#myDriveCategories')).toContainText('Fonts');
  await expect(page.locator('#myDriveItems')).toContainText('Choose a category');
  expect(requests).toEqual([]);
  await page.locator('.mydrive-category-button[aria-label="Open Fonts category"]').click();
  await expect(page).toHaveURL(/driveCategory=Fonts/);
  await expect(page.locator('#myDriveContent')).toHaveClass(/mydrive-category-page/);
  await expect(page.locator('#myDriveCategories')).toBeHidden();
  await expect(page.locator('#myDriveItems')).toContainText('sample-font.ttf');
  await expect(page.locator('#myDriveItems a[download]')).toHaveAttribute('href', '/api/my-drive/assets/font-123/download');
  expect(requests).toEqual(['Fonts']);
  await page.locator('#myDriveItems button', { hasText: 'Font details' }).click();
  await expect(page).toHaveURL(/fontAsset=font-123/);
  await expect(page.locator('.mydrive-page-heading h2')).toHaveText('Font Details');
  await expect(page.locator('#myDriveItems .mydrive-font-detail')).toBeVisible();
  await page.locator('.mydrive-page-back').click();
  await expect(page).toHaveURL(/driveCategory=Fonts/);
  await expect(page.locator('.mydrive-page-heading h2')).toHaveText('Fonts Library');
  await page.locator('.mydrive-page-back').click();
  await expect(page).not.toHaveURL(/driveCategory=/);
  await expect(page.locator('#myDriveCategories')).toBeVisible();
  await expect(page.locator('#myDriveConnect')).toHaveText('Reconnect Google Drive');
});


test('My Drive tab and inline login controls fit a narrow mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/api/admin/session', route => route.fulfill({
    status: 401, contentType: 'application/json', body: JSON.stringify({ authenticated: false })
  }));
  await page.goto('/workspace.html');
  await page.locator('[data-resource-view="my-drive"]').click();
  await expect(page.locator('#myDrivePanel')).toBeVisible();
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }));
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport + 1);
  await expect(page.locator('#myDriveLoginForm')).toBeVisible();
  await expect(page.locator('#myDriveAdminPassword')).toBeVisible();
});

test('Main Editor Workspace navigation opens the persistent My Drive page', async ({ page }) => {
  await page.route('**/api/admin/session', route => route.fulfill({
    status: 401, contentType: 'application/json', body: JSON.stringify({ authenticated: false })
  }));
  await page.goto('/index.html#workspace');
  await expect(page).toHaveURL(/\/workspace\.html$/);
  await expect(page.locator('#myDrivePanel')).toBeAttached();
  await page.locator('[data-resource-view="my-drive"]').click();
  await expect(page.locator('#myDriveLoginForm')).toBeVisible();
});

test('Admin dashboard password field can be shown and hidden', async ({ page }) => {
  await page.route('**/api/admin/session', route => route.fulfill({
    status: 401, contentType: 'application/json', body: JSON.stringify({ error: 'Admin session required.' })
  }));
  await page.goto('/index.html#admin');
  const password = page.locator('.login-password-field input');
  const toggle = page.locator('.login-password-field .password-visibility');
  await expect(password).toHaveAttribute('type', 'password');
  await toggle.click();
  await expect(password).toHaveAttribute('type', 'text');
  await expect(toggle).toHaveAttribute('aria-label', 'Hide password');
  await toggle.click();
  await expect(password).toHaveAttribute('type', 'password');
  await expect(toggle).toHaveAttribute('aria-label', 'Show password');
});


test('Inline Admin login retries session check if the initial signed-out check is still in flight', async ({ page }) => {
  let authenticated = false;
  let sessionCalls = 0;
  let signalInitialSessionStarted: (() => void) | undefined;
  let releaseInitialSession: (() => void) | undefined;
  const initialSessionStarted = new Promise<void>(resolve => { signalInitialSessionStarted = resolve; });
  const initialSessionGate = new Promise<void>(resolve => { releaseInitialSession = resolve; });
  let signalLoginStarted: (() => void) | undefined;
  let releaseLoginResponse: (() => void) | undefined;
  const loginStarted = new Promise<void>(resolve => { signalLoginStarted = resolve; });
  const loginResponseGate = new Promise<void>(resolve => { releaseLoginResponse = resolve; });

  await page.route('**/api/admin/session', async route => {
    sessionCalls += 1;
    if (sessionCalls === 1) {
      const wasAuthenticated = authenticated;
      signalInitialSessionStarted?.();
      await initialSessionGate;
      await route.fulfill({
        status: wasAuthenticated ? 200 : 401,
        contentType: 'application/json',
        body: JSON.stringify({ authenticated: wasAuthenticated })
      });
      return;
    }
    await route.fulfill({
      status: authenticated ? 200 : 401,
      contentType: 'application/json',
      body: JSON.stringify({ authenticated })
    });
  });
  await page.route('**/api/admin/login', async route => {
    authenticated = route.request().postDataJSON().password === 'correct-password';
    signalLoginStarted?.();
    await loginResponseGate;
    await route.fulfill({
      status: authenticated ? 200 : 401,
      contentType: 'application/json',
      body: JSON.stringify({ authenticated, error: authenticated ? undefined : 'Incorrect admin password.' })
    });
  });
  await page.route('**/api/my-drive/session', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ connected: false, expiresAt: null })
  }));

  await page.goto('/workspace.html');
  await page.locator('[data-resource-view="my-drive"]').click();
  await initialSessionStarted;
  await page.locator('#myDriveAdminPassword').fill('correct-password');
  await page.locator('#myDriveLoginSubmit').click();
  await loginStarted;
  await expect(page.locator('#myDriveLoginSubmit')).toBeDisabled();
  releaseLoginResponse?.();
  releaseInitialSession?.();

  await expect(page.locator('#myDriveContent')).toBeVisible();
  await expect(page.locator('#myDriveLoginForm')).toBeHidden();
  await expect(page.locator('#myDriveStatus')).toContainText('Connect Google Drive');
  expect(sessionCalls).toBeGreaterThanOrEqual(2);
});
