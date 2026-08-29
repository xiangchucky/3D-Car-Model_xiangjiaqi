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

const leftState = () => page.evaluate(() => window.__NOVA_PREVIEW__?.getDriverWindowState() ?? null);
const rightState = () => page.evaluate(() => window.__NOVA_PREVIEW__?.getFrontRightWindowState() ?? null);
const leftPoint = () => page.evaluate(() => window.__NOVA_PREVIEW__?.getDriverWindowScreenPoint() ?? null);
const rightPoint = () => page.evaluate(() => window.__NOVA_PREVIEW__?.getFrontRightWindowScreenPoint() ?? null);
const statusText = (id) => page.locator(id).textContent();

const initialLeftPoint = await leftPoint();
const initialRightPoint = await rightPoint();
if (!initialLeftPoint || !initialRightPoint) throw new Error('Window screen points unavailable');

const initial = {
  left: await leftState(),
  right: await rightState(),
  leftText: await statusText('#front-left-status'),
  rightText: await statusText('#front-right-status'),
};

await page.locator('button[data-target="frontLeft"][data-action="open"]').click();
await page.waitForTimeout(120);
const leftOpening = { state: await leftState(), text: await statusText('#front-left-status') };
await page.waitForTimeout(800);
const leftOpened = { state: await leftState(), text: await statusText('#front-left-status'), point: await leftPoint() };

await page.locator('button[data-target="frontLeft"][data-action="close"]').click();
await page.waitForTimeout(850);

const driverPoint = await leftPoint();
if (!driverPoint) throw new Error('Driver window screen point unavailable');
await page.mouse.click(driverPoint.x, driverPoint.y);
await page.waitForTimeout(120);
const modelClickSync = { state: await leftState(), text: await statusText('#front-left-status') };
await page.waitForTimeout(800);

await page.locator('button[data-target="all"][data-action="close"]').click();
await page.waitForTimeout(850);

await page.locator('button[data-target="frontRight"][data-action="open"]').click();
await page.waitForTimeout(920);
const rightOpened = { state: await rightState(), text: await statusText('#front-right-status'), point: await rightPoint() };

await page.locator('button[data-target="all"][data-action="open"]').click();
await page.waitForTimeout(920);
const allOpened = {
  left: await leftState(),
  right: await rightState(),
  leftText: await statusText('#front-left-status'),
  rightText: await statusText('#front-right-status'),
};

await page.locator('button[data-target="all"][data-action="close"]').click();
await page.waitForTimeout(920);
const allClosed = {
  left: await leftState(),
  right: await rightState(),
  leftText: await statusText('#front-left-status'),
  rightText: await statusText('#front-right-status'),
};

const canvas = page.locator('canvas');
const canvasBox = await canvas.boundingBox();
if (!canvasBox) throw new Error('Canvas bounds unavailable');
await page.mouse.move(canvasBox.x + canvasBox.width * 0.62, canvasBox.y + canvasBox.height * 0.42);
await page.mouse.down();
await page.mouse.move(canvasBox.x + canvasBox.width * 0.36, canvasBox.y + canvasBox.height * 0.42, { steps: 14 });
await page.mouse.up();
await page.waitForTimeout(600);
const rotatedPoint = await leftPoint();
await page.locator('#reset-camera').click();
await page.waitForTimeout(1800);
const resetPoint = await leftPoint();

const panelBox = await page.locator('.control-panel').boundingBox();
await page.screenshot({ path: 'control-panel-verification.png', fullPage: true });

const movedDown = (before, after) => Boolean(before && after && after.y - before.y > 15);
const pointDistance = (a, b) => a && b ? Math.hypot(a.x - b.x, a.y - b.y) : Infinity;
const assertions = {
  initialStatusClosed: initial.leftText === '已关闭' && initial.rightText === '已关闭',
  panelEntersOpening: leftOpening.state?.phase === 'opening' && leftOpening.text?.startsWith('正在下降'),
  panelOpensRealLeftGlass: leftOpened.state?.phase === 'open' && leftOpened.text === '已打开' && movedDown(initialLeftPoint, leftOpened.point),
  modelClickUpdatesPanel: modelClickSync.state?.phase === 'opening' && modelClickSync.text?.startsWith('正在下降'),
  panelOpensRealRightGlass: rightOpened.state?.phase === 'open' && rightOpened.text === '已打开' && movedDown(initialRightPoint, rightOpened.point),
  allOpenSynchronizes: allOpened.left?.phase === 'open' && allOpened.right?.phase === 'open' && allOpened.leftText === '已打开' && allOpened.rightText === '已打开',
  allCloseSynchronizes: allClosed.left?.phase === 'closed' && allClosed.right?.phase === 'closed' && allClosed.leftText === '已关闭' && allClosed.rightText === '已关闭',
  resetCameraWorks: pointDistance(initialLeftPoint, rotatedPoint) > 10 && pointDistance(initialLeftPoint, resetPoint) < 12,
  panelFitsViewport: Boolean(panelBox && panelBox.x >= 0 && panelBox.y >= 0 && panelBox.x + panelBox.width <= 1440 && panelBox.y + panelBox.height <= 900),
  noRuntimeErrors: pageErrors.length === 0 && consoleErrors.length === 0 && failedRequests.length === 0,
};

console.log(JSON.stringify({
  initial,
  leftOpening,
  leftOpened,
  modelClickSync,
  rightOpened,
  allOpened,
  allClosed,
  points: { initialLeftPoint, initialRightPoint, rotatedPoint, resetPoint },
  panelBox,
  assertions,
  pageErrors,
  consoleErrors,
  failedRequests,
  screenshot: 'control-panel-verification.png',
}, null, 2));

await browser.close();
if (Object.values(assertions).some((value) => !value)) process.exitCode = 1;
