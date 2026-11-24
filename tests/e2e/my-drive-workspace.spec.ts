import { test, expect } from '@playwright/test';

test('My Drive remains an independent tab and does not replace Free Sources', async ({ page }) => {
  await page.goto('/workspace.html');
  const sounds = page.locator('[data-resource-panel="sounds"]');
  const fonts = page.locator('[data-resource-panel="fonts"]');
  const myDrive = page.locator('[data-resource-panel="my-drive"]');
  await expect(sounds).toBeVisible();
  await page.locator('[data-resource-view="my-drive"]').click();
  await expect(myDrive).toBeVisible();
  await expect(sounds).toBeHidden();
  await expect(fonts).toBeHidden();
  await page.locator('[data-resource-view="fonts"]').click();
  await expect(fonts).toBeVisible();
  await page.locator('[data-resource-view="sounds"]').click();
  await expect(sounds).toBeVisible();
});

test('Signed-out Workspace points to the existing Admin Dashboard login and never asks for a second password', async ({ page }) => {
  await page.route('**/api/admin/session', route => route.fulfill({
    status: 401, contentType: 'application/json', body: JSON.stringify({ authenticated: false, error: 'Admin session required.' })
  }));
  await page.goto('/workspace.html');
  await page.locator('[data-resource-view="my-drive"]').click();
  await expect(page.locator('#myDriveGate')).toBeVisible();
  await expect(page.locator('#myDriveGate')).toContainText('Sign in once through the MAP132 Admin Dashboard');
  await expect(page.locator('#myDriveGate a')).toHaveAttribute('href', '/#admin');
  await expect(page.locator('#myDriveLoginForm')).toHaveCount(0);
  await expect(page.locator('#myDriveAdminPassword')).toHaveCount(0);
  await expect(page.locator('#myDriveLogout')).toHaveCount(0);
  await expect(page.locator('#myDriveContent')).toBeHidden();
});
test('Workspace reuses the existing Admin Dashboard session cookie without a second login', async ({ page, context }) => {
  await context.addCookies([{
    name: 'map132_admin', value: 'existing-dashboard-session', url: 'http://127.0.0.1:5173',
    httpOnly: true, secure: false, sameSite: 'Lax'
  }]);
  let sessionCookieSeen = false;
  await page.route('**/api/admin/session', async route => {
    sessionCookieSeen = (route.request().headers()['cookie'] || '').includes('map132_admin=existing-dashboard-session');
    await route.fulfill({
      status: sessionCookieSeen ? 200 : 401,
      contentType: 'application/json',
      body: JSON.stringify({ authenticated: sessionCookieSeen })
    });
  });
  await page.route('**/api/my-drive/session', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ connected: false, expiresAt: null })
  }));
  await page.goto('/workspace.html');
  await expect(page.locator('#myDriveGate')).toBeHidden();
  await expect(page.locator('#myDriveContent')).toBeVisible();
  await expect(page.locator('#myDriveStatus')).toContainText('Connect Google Drive');
  await expect(page.locator('#myDriveLoginForm')).toHaveCount(0);
  await expect(page.locator('#myDriveAdminPassword')).toHaveCount(0);
  await expect(page.locator('#myDriveLogout')).toHaveCount(0);
  await expect(page.locator('#aiCommandCenterTab')).toBeVisible();
  await expect(page.locator('#aiCommandCenterAccess')).toHaveText('ADMIN SESSION VERIFIED');
  expect(sessionCookieSeen).toBe(true);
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
  await expect(page.locator('#myDriveLoginForm')).toHaveCount(0);
  await expect(page.locator('#myDriveLogout')).toHaveCount(0);
  await expect(page.locator('#myDriveConnect')).toHaveText('Connect Google Drive');
  await expect(page.locator('#myDriveStatus')).toContainText('You are logged in');
});

test('Connected My Drive displays saved persistent assets', async ({ page }) => {
  await page.route('**/api/admin/session', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ authenticated: true })
  }));
  await page.route('**/api/my-drive/session', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ connected: true, expiresAt: Date.now() + 60000 })
  }));
  await page.route('**/api/my-drive/assets?limit=50', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ assets: [{
      id: 'font-123', name: 'sample-font.ttf', kind: 'font', size: 1024,
      contentType: 'font/ttf', storedAt: '2026-11-12T10:00:00.000Z', licenseStatus: 'unverified'
    }], cursor: null })
  }));
  await page.goto('/workspace.html');
  await page.locator('[data-resource-view="my-drive"]').click();
  await expect(page.locator('#myDriveContent')).toBeVisible();
  await expect(page.locator('#myDriveItems')).toContainText('sample-font.ttf');
  await expect(page.locator('#myDriveItems a[download]')).toHaveAttribute('href', '/api/my-drive/assets/font-123/download');
  await expect(page.locator('#myDriveConnect')).toHaveText('Reconnect Google Drive');
});

test('My Drive tab and shared-session gate fit a narrow mobile viewport', async ({ page }) => {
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
  await expect(page.locator('#myDriveGate a')).toBeVisible();
  await expect(page.locator('#myDriveAdminPassword')).toHaveCount(0);
});

test('Main Editor Workspace navigation opens the persistent My Drive page', async ({ page }) => {
  await page.route('**/api/admin/session', route => route.fulfill({
    status: 401, contentType: 'application/json', body: JSON.stringify({ authenticated: false })
  }));
  await page.goto('/index.html#workspace');
  await expect(page).toHaveURL(/\/workspace\.html$/);
  await expect(page.locator('#myDrivePanel')).toBeAttached();
  await page.locator('[data-resource-view="my-drive"]').click();
  await expect(page.locator('#myDriveGate a')).toBeVisible();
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


test('AI Command Center remains inside Editor Workspace and fits mobile with the shared Admin session', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/api/admin/session', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ authenticated: true })
  }));
  await page.route('**/api/agent-queue/status', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ available: false, counts: {} })
  }));
  await page.route('**/api/agent-queue/tasks**', route => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify({ tasks: [] })
  }));
  await page.goto('/workspace.html');
  const tab = page.locator('#aiCommandCenterTab');
  await expect(tab).toBeVisible();
  await expect(tab.locator('xpath=..')).toHaveClass(/resource-switcher/);
  await tab.click();
  await expect(page.locator('#aiCommandCenterPanel')).toBeVisible();
  const dimensions = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth
  }));
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport + 1);
});
