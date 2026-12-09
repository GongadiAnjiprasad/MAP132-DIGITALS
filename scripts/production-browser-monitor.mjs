import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

const target = process.env.MAP132_SITE_URL || 'https://map132-digitals.anji-gongadi.workers.dev/';
const outputDir = 'artifacts/production-browser-monitor';
await mkdir(outputDir, { recursive: true });

const report = {
  checkedAt: new Date().toISOString(),
  target,
  checks: [],
  failures: [],
};

const browser = await chromium.launch({ headless: true });
try {
  for (const viewport of [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'mobile', width: 390, height: 844 },
  ]) {
    const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height } });
    const page = await context.newPage();
    const pageErrors = [];
    const consoleErrors = [];
    const failedRequests = [];
    page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()); });
    page.on('pageerror', error => pageErrors.push(error.message));
    page.on('requestfailed', request => {
      failedRequests.push({
        url: request.url(),
        resourceType: request.resourceType(),
        error: request.failure()?.errorText || 'request failed',
      });
    });

    try {
      const response = await page.goto(target, { waitUntil: 'load', timeout: 45000 });
      const status = response?.status() ?? 0;
      // The site hydrates client-side. Do not inspect the body at DOMContentLoaded:
      // that can observe only the static shell and produce a false empty-page alarm.
      await page.waitForFunction(
        () => {
          const root = document.querySelector('#root');
          return Boolean(root?.childElementCount) && (root.innerText?.trim().length || 0) >= 40;
        },
        null,
        { timeout: 20000 }
      ).catch(() => {});
      const details = await page.evaluate(() => {
        const root = document.querySelector('#root');
        return {
          title: document.title.trim(),
          description: document.querySelector('meta[name="description"]')?.getAttribute('content')?.trim() || '',
          viewportMeta: document.querySelector('meta[name="viewport"]')?.getAttribute('content') || '',
          bodyTextLength: document.body?.innerText?.trim().length || 0,
          rootChildCount: root?.childElementCount || 0,
          rootTextLength: root?.innerText?.trim().length || 0,
          rootTextSample: root?.innerText?.trim().slice(0, 240) || '',
          rootHtmlSample: root?.innerHTML?.slice(0, 500) || '',
          documentWidth: document.documentElement.scrollWidth,
          viewportWidth: window.innerWidth,
        };
      });

      const check = { viewport: viewport.name, status, ...details, pageErrors, consoleErrors, failedRequests };
      report.checks.push(check);

      if (status < 200 || status >= 400) report.failures.push(`${viewport.name}: homepage returned HTTP ${status}`);
      if (!details.title) report.failures.push(`${viewport.name}: missing document title`);
      if (!details.description) report.failures.push(`${viewport.name}: missing meta description`);
      if (!details.viewportMeta) report.failures.push(`${viewport.name}: missing viewport meta`);
      if (details.rootChildCount === 0 || details.rootTextLength < 40) {
        report.failures.push(`${viewport.name}: React app did not render expected page content (root children: ${details.rootChildCount}, root text: ${details.rootTextLength})`);
      }
      if (details.documentWidth > details.viewportWidth + 2) report.failures.push(`${viewport.name}: horizontal overflow (${details.documentWidth}px > ${details.viewportWidth}px)`);
      if (pageErrors.length) report.failures.push(`${viewport.name}: ${pageErrors.length} uncaught browser error(s)`);
      if (failedRequests.length) report.failures.push(`${viewport.name}: ${failedRequests.length} failed network request(s)`);

      if (report.failures.length) {
        await page.screenshot({ path: `${outputDir}/${viewport.name}.png`, fullPage: true }).catch(() => {});
      }
    } catch (error) {
      report.failures.push(`${viewport.name}: navigation/check failed: ${error.message}`);
      await page.screenshot({ path: `${outputDir}/${viewport.name}-failure.png`, fullPage: true }).catch(() => {});
    } finally {
      await context.close();
    }
  }

  const request = await browser.newPage();
  for (const path of ['/robots.txt', '/sitemap.xml']) {
    try {
      const response = await request.goto(new URL(path, target).toString(), { waitUntil: 'domcontentloaded', timeout: 30000 });
      const status = response?.status() ?? 0;
      report.checks.push({ endpoint: path, status });
      if (status < 200 || status >= 400) report.failures.push(`${path}: returned HTTP ${status}`);
    } catch (error) {
      report.failures.push(`${path}: request failed: ${error.message}`);
    }
  }
  await request.close();
} finally {
  await browser.close();
}

await writeFile(`${outputDir}/report.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (report.failures.length) {
  console.error(`MAP132 production browser monitor found ${report.failures.length} failure(s).`);
  process.exitCode = 1;
} else {
  console.log('MAP132 production browser monitor passed desktop, mobile, robots and sitemap checks.');
}
