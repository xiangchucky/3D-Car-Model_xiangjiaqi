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

async function rightState() {
  return page.evaluate(() => window.__NOVA_PREVIEW__?.getFrontRightWindowState() ?? null);
}

async function leftState() {
  return page.evaluate(() => window.__NOVA_PREVIEW__?.getDriverWindowState() ?? null);
}

async function rightPoint() {
  const result = await page.evaluate(() => window.__NOVA_PREVIEW__?.getFrontRightWindowScreenPoint() ?? null);
  if (!result) throw new Error('Front-right window screen point unavailable');
  return result;
}

const canvas = page.locator('canvas');
const box = await canvas.boundingBox();
if (!box) throw new Error('Canvas bounds unavailable');

// Rotate from the initial X+ view to the X- side before testing the right glass.
await page.mouse.move(box.x + box.width * 0.65, box.y + box.height * 0.52);
await page.mouse.down();
await page.mouse.move(box.x + box.width * 0.16, box.y + box.height * 0.52, { steps: 24 });
await page.mouse.up();
await page.waitForTimeout(3500);

const initialRight = await rightState();
const initialLeft = await leftState();
const closedPoint = await rightPoint();
await page.mouse.click(closedPoint.x, closedPoint.y);
await page.waitForTimeout(120);
const openingRight = await rightState();
await page.waitForTimeout(800);
const openedRight = await rightState();
const leftAfterOpen = await leftState();
await page.screenshot({ path: 'front-right-window-open.png', fullPage: true });

const openedPoint = await rightPoint();
await page.mouse.click(openedPoint.x, openedPoint.y);
await page.waitForTimeout(120);
const closingRight = await rightState();
await page.waitForTimeout(800);
const closedRight = await rightState();

const dragPoint = await rightPoint();
await page.mouse.move(dragPoint.x, dragPoint.y);
await page.mouse.down();
await page.mouse.move(dragPoint.x + 90, dragPoint.y + 36, { steps: 12 });
await page.mouse.up();
await page.waitForTimeout(850);
const afterDrag = await rightState();

const assertions = {
  startsClosed: initialRight?.phase === 'closed' && initialRight.progress === 0,
  entersOpening: openingRight?.phase === 'opening' && openingRight.progress > 0 && openingRight.progress < 1,
  reachesOpen: openedRight?.phase === 'open' && openedRight.progress === 1,
  entersClosing: closingRight?.phase === 'closing' && closingRight.progress > 0 && closingRight.progress < 1,
  reachesClosed: closedRight?.phase === 'closed' && closedRight.progress === 0,
  dragDoesNotToggle: afterDrag?.phase === 'closed' && afterDrag.progress === 0,
  leftUnaffected: initialLeft?.phase === 'closed' && leftAfterOpen?.phase === 'closed',
  noRuntimeErrors: pageErrors.length === 0 && consoleErrors.length === 0 && failedRequests.length === 0,
};

console.log(JSON.stringify({
  points: { closedPoint, openedPoint },
  states: { initialRight, openingRight, openedRight, closingRight, closedRight, afterDrag, initialLeft, leftAfterOpen },
  assertions,
  pageErrors,
  consoleErrors,
  failedRequests,
  screenshot: 'front-right-window-open.png',
}, null, 2));

await browser.close();
if (Object.values(assertions).some((value) => !value)) process.exitCode = 1;
