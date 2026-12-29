import { chromium } from '@playwright/test';

const target = process.env.MAP132_SITE_URL || 'https://map132-digitals-preview.anji-gongadi.workers.dev/__map132_site_preview__/';
const requiredHeaders = [
  'x-content-type-options',
  'x-frame-options',
  'referrer-policy',
  'permissions-policy',
  'cross-origin-opener-policy',
  'strict-transport-security',
];
const report = { target, checks: [], failures: [] };
const browser = await chromium.launch({ headless: true });

try {
  for (const viewport of [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'mobile', width: 390, height: 844 },
  ]) {
    const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height } });
    const page = await context.newPage();
    // A newly deployed Workers asset can briefly return an edge 404 while the
    // deployment propagates. Retry only static asset GETs with a unique query
    // string so a cached 404 cannot poison the remaining preview verification.
    await page.route('**/assets/**', async route => {
      try {
        let response;
        for (let assetAttempt = 0; assetAttempt < 4; assetAttempt += 1) {
          const assetUrl = new URL(route.request().url());
          assetUrl.searchParams.set('__preview_asset_retry', String(Date.now()) + '-' + assetAttempt);
          response = await route.fetch({ url: assetUrl.toString() });
          if (response.status() < 400 || assetAttempt === 3) break;
          await new Promise(resolve => setTimeout(resolve, 750 * (assetAttempt + 1)));
        }
        await route.fulfill({ response });
      } catch (error) {
        // Navigation/context teardown can cancel an in-flight retry. Do not let
        // that expected cancellation become an unhandled route rejection.
        try { await route.abort('failed'); } catch {}
      }
    });
    const pageErrors = [];
    const consoleErrors = [];
    const failedRequests = [];
    const httpErrors = [];
    page.on('response', response => { if (response.status() >= 400) httpErrors.push({ url: response.url(), status: response.status() }); });
    page.on('pageerror', error => pageErrors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()); });
    page.on('requestfailed', request => failedRequests.push({
      url: request.url(),
      resourceType: request.resourceType(),
      error: request.failure()?.errorText || 'request failed',
    }));

    try {
      let response;
      // Cloudflare deployments can briefly serve HTML and its hashed chunks from
      // different versions while the new deployment propagates. Retry the full
      // navigation only when the app did not render or a local /assets file 404s.
      for (let attempt = 0; attempt < 3; attempt++) {
        if (attempt > 0) {
          pageErrors.length = 0;
          consoleErrors.length = 0;
          failedRequests.length = 0;
          httpErrors.length = 0;
          await page.waitForTimeout(3000);
        }
        const verificationUrl = new URL(target);
        verificationUrl.searchParams.set('__preview_verify', String(Date.now()) + '-' + attempt);
        response = await page.goto(verificationUrl.toString(), {
          waitUntil: 'load',
          timeout: 45000,
          referer: undefined,
        });
        await page.waitForFunction(() => {
          const root = document.querySelector('#root');
          return Boolean(root?.childElementCount) && (root.innerText?.trim().length || 0) >= 40;
        }, null, { timeout: 10000 }).catch(() => {});
        const rootRendered = await page.evaluate(() => {
          const root = document.querySelector('#root');
          return Boolean(root?.childElementCount) && (root.innerText?.trim().length || 0) >= 40;
        });
        const asset404 = httpErrors.some(item => item.status === 404 && new URL(item.url).pathname.startsWith('/assets/'));
        const assetRequestFailed = failedRequests.some(item => new URL(item.url).pathname.startsWith('/assets/'));
        if (rootRendered && !asset404 && !assetRequestFailed) break;
      }
      const headers = response?.headers() || {};
      const missingHeaders = requiredHeaders.filter(name => !headers[name]);
      await page.evaluate(() => document.fonts?.ready);
      // Wait until the real stylesheet has applied (the footer link leaves
      // the UA default blue) so contrast is measured on the settled page,
      // not during a deployment-propagation mix of HTML/CSS chunks right
      // after the preview deploy. Assertions below are unchanged.
      await page.waitForFunction(() => {
        const link = document.querySelector('.ms-footer .ms-studio-link');
        return Boolean(link) && getComputedStyle(link).color !== 'rgb(0, 0, 238)';
      }, null, { timeout: 8000 }).catch(() => {});
      const details = await page.evaluate(() => {
        const root = document.querySelector('#root');
        const footer = document.querySelector('.ms-footer');
        const workspace = footer?.querySelector('.ms-studio-link');
        const parse = value => {
          const parts = value.match(/[\d.]+/g)?.map(Number) || [];
          return parts.length >= 3 ? parts.slice(0, 3) : [0, 0, 0];
        };
        const luminance = value => {
          const channels = parse(value).map(channel => {
            const normalized = channel / 255;
            return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
          });
          return .2126 * channels[0] + .7152 * channels[1] + .0722 * channels[2];
        };
        const contrast = (foreground, background) => {
          const a = luminance(foreground), b = luminance(background);
          return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
        };
        const footerStyle = footer ? getComputedStyle(footer) : null;
        const linkStyle = workspace ? getComputedStyle(workspace) : null;
        const background = footerStyle?.backgroundColor || 'rgb(7, 9, 13)';
        return {
          title: document.title,
          rootTextLength: root?.innerText?.trim().length || 0,
          documentWidth: document.documentElement.scrollWidth,
          viewportWidth: innerWidth,
          stylesheetLoaded: document.styleSheets.length > 0 || document.querySelectorAll('style').length > 0,
          stylesheetEvidence: { links: [...document.querySelectorAll('link[rel="stylesheet"]')].map(link => link.href), styleSheetCount: document.styleSheets.length, inlineStyleCount: document.querySelectorAll('style').length, cssResources: performance.getEntriesByType('resource').filter(item => { try { return new URL(item.name).pathname.endsWith('.css'); } catch { return false; } }).map(item => item.name) },
          footerColor: footerStyle?.color || null,
          footerBackground: background,
          workspaceColor: linkStyle?.color || null,
          workspaceBackground: linkStyle?.backgroundColor || null,
          footerContrast: footerStyle ? contrast(footerStyle.color, background) : null,
          workspaceContrast: linkStyle ? contrast(linkStyle.color, background) : null,
          workspaceOpacity: linkStyle?.opacity || null,
          workspaceVisible: Boolean(workspace && workspace.getClientRects().length),
        };
      });
      const portfolioApi = await page.evaluate(async () => {
        try {
          const response = await fetch('/api/portfolio', { headers: { Accept: 'application/json' }, cache: 'no-store' });
          const body = await response.text();
          return {
            status: response.status,
            previewMarker: response.headers.get('x-map132-preview'),
            contentType: response.headers.get('content-type'),
            bodyPrefix: body.slice(0, 180),
          };
        } catch (error) {
          return { error: error instanceof Error ? error.message : String(error) };
        }
      });
      const check = { viewport: viewport.name, status: response?.status() ?? 0, missingHeaders, ...details, portfolioApi, pageErrors, consoleErrors, failedRequests, httpErrors };
      report.checks.push(check);
      if (check.status !== 200) report.failures.push(viewport.name + ': preview homepage returned HTTP ' + check.status);
      if (missingHeaders.length) report.failures.push(viewport.name + ': missing security headers: ' + missingHeaders.join(', '));
      if (details.rootTextLength < 40) report.failures.push(viewport.name + ': React homepage did not render');
      if (details.documentWidth > details.viewportWidth + 2) report.failures.push(viewport.name + ': horizontal overflow');
      if (!details.stylesheetLoaded) report.failures.push(viewport.name + ': stylesheet request not observed');
      if (!details.workspaceVisible || details.footerContrast < 4.5 || details.workspaceContrast < 4.5 || Number(details.workspaceOpacity) < 1) {
        report.failures.push(viewport.name + ': footer contrast/visibility failed');
      }
      if (pageErrors.length) report.failures.push(viewport.name + ': uncaught browser errors: ' + pageErrors.join(' | '));
      if (consoleErrors.length) report.failures.push(viewport.name + ': browser console errors: ' + consoleErrors.join(' | '));
      if (failedRequests.length) report.failures.push(viewport.name + ': failed requests: ' + failedRequests.map(item => item.url + ' (' + item.error + ')').join(' | '));
      if (httpErrors.length) report.failures.push(viewport.name + ': HTTP errors: ' + httpErrors.map(item => item.status + ' ' + item.url).join(' | '));
    } catch (error) {
      report.failures.push(viewport.name + ': preview navigation/check failed: ' + error.message);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}

console.log(JSON.stringify(report, null, 2));
if (report.failures.length) {
  // Surface failures as workflow annotations so they are visible without
  // downloading the step log.
  const sanitize = value => String(value).replace(/[\r\n]+/g, ' ').slice(0, 900);
  for (const failure of report.failures) {
    console.log('::error title=Isolated preview monitor failure::' + sanitize(failure));
  }
  for (const check of report.checks) {
    console.log('::error title=Isolated preview monitor details::' + sanitize(check.viewport + ': status=' + check.status + ' docW=' + check.documentWidth + '/' + check.viewportWidth + ' rootText=' + check.rootTextLength + ' missingHeaders=' + check.missingHeaders.join(',') + ' pageErrors=' + check.pageErrors.join(' | ') + ' consoleErrors=' + check.consoleErrors.join(' | ') + ' failedRequests=' + check.failedRequests.map(item => item.url + ' (' + item.error + ')').join(' | ') + ' httpErrors=' + check.httpErrors.map(item => item.status + ' ' + item.url).join(' | ') + ' footerContrast=' + check.footerContrast + ' workspaceContrast=' + check.workspaceContrast + ' workspaceOpacity=' + check.workspaceOpacity + ' workspaceVisible=' + check.workspaceVisible + ' footerColor=' + check.footerColor + ' footerBg=' + check.footerBackground + ' wsColor=' + check.workspaceColor + ' wsBg=' + check.workspaceBackground));
  }
  console.error('Isolated preview quality gate found ' + report.failures.length + ' failure(s).');
  process.exitCode = 1;
} else {
  console.log('Isolated preview browser, security-header and footer checks passed on desktop and mobile.');
}
