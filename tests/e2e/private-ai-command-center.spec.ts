import { test, expect } from '@playwright/test';

test('Agent Health tab stays discoverable but private panel stays hidden without an admin session or preview marker', async ({ page }) => {
  await page.route('**/api/admin/session', route => route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ authenticated: false }) }));
  await page.route('**/api/_workspace-preview', route => route.fulfill({ status: 404, contentType: 'application/json', body: '{}' }));
  await page.goto('/workspace.html');
  await expect(page.locator('#aiCommandCenterTab')).toBeVisible();
  await expect(page.locator('#aiCommandCenterPanel')).toBeHidden();
  await expect(page.locator('#aiCommandCenterAccess')).toHaveText('ADMIN SESSION REQUIRED');
});

test('valid admin session reveals the AI Command Center and its setup shell', async ({ page }) => {
  await page.route('**/api/admin/session', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ authenticated: true }) }));
  await page.route('**/api/agent-queue/status', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ available: false, counts: {} }) }));
  await page.route('**/api/agent-queue/tasks**', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ tasks: [] }) }));
  await page.route('**/api/agent-diagnostics', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'limited', mode: 'read_only_deterministic', aiInferenceInvoked: false, storageWritten: false, checks: [{ id: 'queue_status', label: 'Queue status endpoint', status: 'pass', detail: 'Queue is responding.' }, { id: 'ai_execution_gate', label: 'AI execution safety gate', status: 'blocked', detail: 'AI remains disabled.' }] }) }));
  await page.goto('/workspace.html');
  const tab = page.locator('#aiCommandCenterTab');
  await expect(tab).toBeVisible();
  await tab.click();
  const panel = page.locator('#aiCommandCenterPanel');
  await expect(panel).toBeVisible();
  await expect(panel.getByText('ADMIN SESSION VERIFIED')).toBeVisible();
  await expect(panel.getByText('Private durable task queue connected after deployment. Tasks can pause safely at free limits and resume after reset; daily recurring jobs are not enabled yet.')).toBeVisible();
  await expect(panel.locator('#aiQueueForm')).toBeHidden();
  await expect(panel.locator('#aiQueueStatus')).toContainText('paused');
  await expect(panel.locator('#aiQueueStatus')).toContainText('No paid service will be used.');
  await expect(panel.locator('#agentDiagnosticsTitle')).toHaveText('System diagnostics');
  await expect(panel.locator('#agentDiagnosticsSummary')).toContainText('LIMITED');
  await expect(panel.locator('#agentDiagnosticsChecks')).toContainText('Queue is responding.');
  await expect(panel.locator('#agentDiagnosticsChecks')).toContainText('AI remains disabled.');
  await expect(panel.locator('.ai-agent-card')).toHaveCount(0);
  await expect(panel.getByText(/Provider:|Neurons|GLM-4.7-Flash/)).toHaveCount(0);
});

test('isolated preview marker reveals only the read-only UI review shell', async ({ page }) => {
  await page.route('**/api/admin/session', route => route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ authenticated: false }) }));
  await page.route('**/api/_workspace-preview', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ preview: true, authenticated: false, readOnly: true }) }));
  let diagnosticsRequested = false;
  await page.route('**/api/agent-diagnostics', route => { diagnosticsRequested = true; return route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ error: 'Admin session required' }) }); });
  await page.goto('/workspace.html');
  const tab = page.locator('#aiCommandCenterTab');
  await expect(tab).toBeVisible();
  await tab.click();
  const panel = page.locator('#aiCommandCenterPanel');
  await expect(panel).toBeVisible();
  await expect(panel.getByText('ISOLATED PREVIEW · UI REVIEW ONLY')).toBeVisible();
  await expect(panel.getByText('No production data, admin actions or AI execution are available in this preview.')).toBeVisible();
  await expect(panel.locator('#agentDiagnosticsSummary')).toContainText('available only inside an authenticated admin session');
  await expect(panel.locator('#agentDiagnosticsRefresh')).toBeDisabled();
  expect(diagnosticsRequested).toBe(false);
});
