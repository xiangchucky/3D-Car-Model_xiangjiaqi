import { chromium } from '@playwright/test';

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const pageErrors = [];
const consoleErrors = [];
const failedRequests = [];

page.on('pageerror', (error) => pageErrors.push(error.message));
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text());
});
page.on('requestfailed', (request) => {
  failedRequests.push(`${request.url()} :: ${request.failure()?.errorText ?? 'unknown'}`);
});

await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
await page.waitForFunction(() => document.documentElement.dataset.modelReady === 'true');

async function state() {
  return page.evaluate(() => window.__NOVA_PREVIEW__?.getDriverWindowState() ?? null);
}

async function point() {
  const result = await page.evaluate(() => window.__NOVA_PREVIEW__?.getDriverWindowScreenPoint() ?? null);
  if (!result) throw new Error('Driver window screen point unavailable');
  return result;
}

const initial = await state();
const closedPoint = await point();
await page.mouse.move(closedPoint.x, closedPoint.y);
await page.waitForTimeout(250);
await page.screenshot({ path: 'driver-window-hover.png', fullPage: true });

await page.mouse.click(closedPoint.x, closedPoint.y);
await page.waitForTimeout(120);
const opening = await state();
await page.waitForTimeout(800);
const opened = await state();
await page.screenshot({ path: 'driver-window-open.png', fullPage: true });

const openedPoint = await point();
await page.mouse.click(openedPoint.x, openedPoint.y);
await page.waitForTimeout(120);
const closing = await state();
await page.waitForTimeout(800);
const closedAgain = await state();

const dragPoint = await point();
await page.mouse.move(dragPoint.x, dragPoint.y);
await page.mouse.down();
await page.mouse.move(dragPoint.x + 90, dragPoint.y + 36, { steps: 12 });
await page.mouse.up();
await page.waitForTimeout(850);
const afterDrag = await state();

const assertions = {
  startsClosed: initial?.phase === 'closed' && initial.progress === 0,
  entersOpening: opening?.phase === 'opening' && opening.progress > 0 && opening.progress < 1,
  reachesOpen: opened?.phase === 'open' && opened.progress === 1,
  entersClosing: closing?.phase === 'closing' && closing.progress > 0 && closing.progress < 1,
  reachesClosed: closedAgain?.phase === 'closed' && closedAgain.progress === 0,
  dragDoesNotToggle: afterDrag?.phase === 'closed' && afterDrag.progress === 0,
  noRuntimeErrors: pageErrors.length === 0 && consoleErrors.length === 0 && failedRequests.length === 0,
};

const report = {
  points: { closedPoint, openedPoint, dragPoint },
  states: { initial, opening, opened, closing, closedAgain, afterDrag },
  assertions,
  pageErrors,
  consoleErrors,
  failedRequests,
  screenshots: ['driver-window-hover.png', 'driver-window-open.png'],
};

console.log(JSON.stringify(report, null, 2));
await browser.close();

if (Object.values(assertions).some((value) => !value)) process.exitCode = 1;

