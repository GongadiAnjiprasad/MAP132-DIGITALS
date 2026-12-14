import { test, expect } from '@playwright/test';

test('AI agent navigation and command center are absent from the private workspace', async ({ page }) => {
  let agentApiRequests = 0;
  await page.route('**/api/agent-**', async route => {
    agentApiRequests += 1;
    await route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
  });
  await page.goto('/workspace.html?workspacePage=agent-health');
  await expect(page.locator('.workspace-page-links [data-workspace-page]')).toHaveCount(3);
  await expect(page.locator('[data-workspace-page="cinematic-studio"]')).toBeVisible();
  await expect(page.locator('#aiCommandCenterTab')).toHaveCount(0);
  await expect(page.locator('#aiCommandCenterPanel')).toHaveCount(0);
  await expect(page.locator('#workspaceHomePage')).toBeVisible();
  await expect(page.locator('body')).not.toContainText('Agent Health');
  await expect(page.locator('body')).not.toContainText('AI Command Center');
  expect(agentApiRequests).toBe(0);
});
